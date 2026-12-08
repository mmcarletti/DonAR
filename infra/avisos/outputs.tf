output "lambda_name" {
  value = aws_lambda_function.avisos.function_name
}

output "schedule" {
  value = "${aws_scheduler_schedule.diario.schedule_expression} (${aws_scheduler_schedule.diario.state})"
}

output "ses_identity_verified" {
  value = aws_sesv2_email_identity.from.verified_for_sending_status
}
