module "main" {
  source = "../../modules/main"

  project_name = var.project_name
  environment  = var.environment
  aws_region   = var.aws_region
}

output "module_outputs" {
  description = "Outputs from the main module"
  value       = module.main
}
