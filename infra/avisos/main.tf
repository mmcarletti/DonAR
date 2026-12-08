# Fase 2 de DonAR: avisos por mail.
# EventBridge Scheduler dispara una vez por día una Lambda que lee la base como service_role
# (firma IAM, amplifygen3:Connect solo sobre la rama del backend) y manda los mails por SES.
terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.70"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }
  backend "s3" {
    key          = "avisos/terraform.tfstate"
    use_lockfile = true
    encrypt      = true
  }
}

provider "aws" {
  region              = var.region
  allowed_account_ids = [var.aws_account_id]
  default_tags {
    tags = {
      Project   = "donar"
      Component = "avisos"
      Env       = var.env
      ManagedBy = "terraform"
    }
  }
}

locals {
  name       = "donar-avisos-${var.env}"
  branch_arn = "arn:aws:amplifygen3:${var.region}:${var.aws_account_id}:app/${var.amplify_app}/environment/${var.env}/branch/${var.amplify_branch}"
}

# ---------------------------------------------------------------- remitente (SES)
# Al crearla, SES manda un mail de verificación a esa dirección: hay que abrir el link.
# Mientras la cuenta esté en el sandbox de SES, solo se puede mandar a direcciones verificadas.
resource "aws_sesv2_email_identity" "from" {
  email_identity = var.from_email
}

# ---------------------------------------------------------------- Lambda
data "archive_file" "lambda" {
  type        = "zip"
  source_file = "${path.module}/../../functions/avisos/dist/index.mjs"
  output_path = "${path.module}/.build/avisos.zip"
}

resource "aws_cloudwatch_log_group" "lambda" {
  name              = "/aws/lambda/${local.name}"
  retention_in_days = 14
}

resource "aws_iam_role" "lambda" {
  name = local.name
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

# Mínimo privilegio: escribir sus logs, conectarse a UNA rama del backend y mandar mails solo
# desde el remitente verificado.
resource "aws_iam_role_policy" "lambda" {
  name = "avisos"
  role = aws_iam_role.lambda.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "Logs"
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "${aws_cloudwatch_log_group.lambda.arn}:*"
      },
      {
        Sid      = "BackendServiceRole"
        Effect   = "Allow"
        Action   = "amplifygen3:Connect"
        Resource = local.branch_arn
      },
      {
        Sid      = "EnviarDesdeElRemitente"
        Effect   = "Allow"
        Action   = "ses:SendEmail"
        Resource = "*"
        Condition = {
          StringEquals = { "ses:FromAddress" = var.from_email }
        }
      },
    ]
  })
}

resource "aws_lambda_function" "avisos" {
  function_name    = local.name
  role             = aws_iam_role.lambda.arn
  runtime          = "nodejs22.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = data.archive_file.lambda.output_path
  source_code_hash = data.archive_file.lambda.output_base64sha256
  memory_size      = 256
  timeout          = 120
  # Sin concurrencia reservada: la cuenta está en el mínimo de Lambda (10) y AWS no deja reservar.
  # Dos corridas en paralelo no duplican avisos: cada uno se registra (clave única) antes de mandarse.

  environment {
    variables = {
      AMPLIFY_BACKEND_URL = var.backend_url
      APP_URL             = var.app_url
      FROM_EMAIL          = var.from_email
      DRY_RUN             = tostring(var.dry_run)
    }
  }

  logging_config {
    log_format = "Text"
    log_group  = aws_cloudwatch_log_group.lambda.name
  }

  depends_on = [aws_iam_role_policy.lambda]
}

# ---------------------------------------------------------------- tarea diaria
resource "aws_iam_role" "scheduler" {
  name = "${local.name}-scheduler"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "scheduler.amazonaws.com" }
      Action    = "sts:AssumeRole"
      Condition = { StringEquals = { "aws:SourceAccount" = var.aws_account_id } }
    }]
  })
}

resource "aws_iam_role_policy" "scheduler" {
  name = "invocar-avisos"
  role = aws_iam_role.scheduler.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "lambda:InvokeFunction"
      Resource = aws_lambda_function.avisos.arn
    }]
  })
}

resource "aws_scheduler_schedule" "diario" {
  name                         = local.name
  description                  = "Avisos de DonAR: falta tu grupo / ya podés volver a donar"
  schedule_expression          = var.schedule
  schedule_expression_timezone = "America/Argentina/Cordoba"
  state                        = var.schedule_enabled ? "ENABLED" : "DISABLED"

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = aws_lambda_function.avisos.arn
    role_arn = aws_iam_role.scheduler.arn
    input    = jsonencode({})
    retry_policy {
      maximum_retry_attempts = 0 # no reintentar: el registro de avisos ya evita duplicados, pero mejor no forzar
    }
  }
}
