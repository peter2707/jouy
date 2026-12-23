# Values for the dev environment. Copy this file to add staging later.
environment    = "dev"
location       = "southeastasia"
monthly_budget = 20

# Set these two before you run plan. Don't commit a real email if the repo goes public;
# pass it with -var instead, or use a git-ignored *.auto.tfvars file.
subscription_id = "00000000-0000-0000-0000-000000000000"
alert_email     = "you@example.com"
