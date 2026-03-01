variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "${{ values.awsRegion }}"
}

variable "environment" {
  description = "Environment name"
  type        = string
  default     = "dev"
}

variable "project_name" {
  description = "Project name"
  type        = string
  default     = "${{ values.name }}"
}
