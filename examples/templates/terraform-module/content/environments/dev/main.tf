terraform {
  required_version = ">= ${{ values.terraformVersion }}"

  backend "s3" {
    bucket         = "${{ values.stateBucketName }}"
    key            = "${{ values.name }}/dev/terraform.tfstate"
    region         = "${{ values.awsRegion }}"
    encrypt        = true
    dynamodb_table = "terraform-locks"
  }

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Environment = var.environment
      Project     = var.project_name
      ManagedBy   = "terraform"
    }
  }
}
