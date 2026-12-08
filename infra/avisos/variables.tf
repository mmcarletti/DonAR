variable "aws_account_id" {
  description = "Cuenta de AWS de DonAR. Terraform se niega a correr en cualquier otra."
  type        = string
}

variable "region" {
  type    = string
  default = "us-east-1"
}

variable "env" {
  description = "Entorno de Amplify cuyo backend leen los avisos."
  type        = string
  default     = "preview"
}

variable "amplify_app" {
  type    = string
  default = "donar"
}

variable "amplify_branch" {
  description = "Rama del backend: source-upload para los deploys por CLI fuera de production, production en production."
  type        = string
  default     = "source-upload"
}

variable "backend_url" {
  description = "AMPLIFY_BACKEND_URL del entorno (aws amplifygen3 deployment get --env <env> --output json)."
  type        = string
}

variable "app_url" {
  description = "URL pública de la app, para los links de los mails."
  type        = string
}

variable "from_email" {
  description = "Remitente de los avisos. SES lo verifica por mail."
  type        = string
}

variable "dry_run" {
  description = "true: calcula los avisos y los loguea, pero no manda ni registra nada."
  type        = bool
  default     = true
}

variable "schedule" {
  description = "Cuándo corre, en hora de Córdoba."
  type        = string
  default     = "cron(0 9 * * ? *)" # todos los días a las 9
}

variable "schedule_enabled" {
  type    = bool
  default = false
}
