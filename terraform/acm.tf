resource "aws_acm_certificate" "backend" {
  domain_name       = "api.learnops.co.in"
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }

  tags = {
    Name = "devops-backend-api-certificate"
  }
}

resource "aws_acm_certificate" "frontend" {
  domain_name               = var.frontend_domain
  subject_alternative_names = [var.frontend_www_domain]
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }

  tags = {
    Name = "devops-frontend-web-certificate"
  }
}

output "acm_dns_validation_records" {
  description = "Add these CNAME validation records in GoDaddy to validate backend API and frontend certificates"

  value = {
    backend = [
      for dvo in aws_acm_certificate.backend.domain_validation_options : {
        domain = dvo.domain_name
        name   = dvo.resource_record_name
        type   = dvo.resource_record_type
        value  = dvo.resource_record_value
      }
    ]
    frontend = [
      for dvo in aws_acm_certificate.frontend.domain_validation_options : {
        domain = dvo.domain_name
        name   = dvo.resource_record_name
        type   = dvo.resource_record_type
        value  = dvo.resource_record_value
      }
    ]
  }
}
