module "s3_bucket" {
  source = "../../modules/s3"

  bucket_name        = "${var.project_name}-${var.environment}-bucket"
  versioning_enabled = var.versioning_enabled
  tags = {
    Environment = var.environment
    Project     = var.project_name
    ManagedBy   = "Terraform"
  }
}
