variable "aws_account_id" {
  description = "Cuenta de AWS donde vive DonAR. Terraform se niega a correr en cualquier otra."
  type        = string
}

variable "region" {
  type    = string
  default = "us-east-1"
}
