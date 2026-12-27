resource "aws_acm_certificate" "cloudfront" {
  provider = aws.us_east_1

  domain_name               = var.frontend_domain
  subject_alternative_names = [var.frontend_www_domain]
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }

  tags = {
    Name = "devops-cloudfront-frontend-certificate"
  }
}

output "cloudfront_certificate_dns_validation_records" {
  description = "DNS validation records for the CloudFront certificate"

  value = [
    for dvo in aws_acm_certificate.cloudfront.domain_validation_options : {
      domain = dvo.domain_name
      name   = dvo.resource_record_name
      type   = dvo.resource_record_type
      value  = dvo.resource_record_value
    }
  ]
}
