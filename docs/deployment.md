# Deploying to Azure

Nothing in Azure exists yet. For a free demo, use [the home server](home-server.md) instead. This is the one-time setup for week 5, when the features work
locally. Every step here runs from your own computer with the Azure CLI, and each one creates
something that can cost money, so set the budget alert first.

## 1. Terraform state storage

```bash
az login
az group create -n rg-jouy-tfstate -l southeastasia
az storage account create -n <globally-unique-name> -g rg-jouy-tfstate \
  --sku Standard_LRS --min-tls-version TLS1_2 --allow-blob-public-access false
az storage container create -n tfstate --account-name <that-name> --auth-mode login
# Give yourself data access to the state container (use your own user's object id):
az role assignment create --role "Storage Blob Data Contributor" \
  --assignee <your-object-id> \
  --scope $(az storage account show -n <that-name> -g rg-jouy-tfstate --query id -o tsv)
```

## 2. First apply from your computer

```bash
cd infra/terraform
cp backend.hcl.example backend.hcl            # fill in the storage account name
terraform init -backend-config=backend.hcl
terraform plan  -var-file=environments/dev.tfvars \
  -var="subscription_id=<id>" -var="alert_email=<your email>"
terraform apply -var-file=environments/dev.tfvars \
  -var="subscription_id=<id>" -var="alert_email=<your email>"
```

Read the plan before you apply it. Then commit `.terraform.lock.hcl` so CI uses the same provider
versions.

## 3. Let GitHub Actions deploy without a password

1. Create an app registration for the pipeline:
   `az ad app create --display-name github-jouy`, then
   `az ad sp create --id <appId>`.
2. Add a federated credential so only this repository's `dev` environment can sign in as it:
   issuer `https://token.actions.githubusercontent.com`, subject
   `repo:<your-github-user>/jouy:environment:dev`, audience
   `api://AzureADTokenExchange`.
3. Give it the roles Terraform needs: Contributor, plus Role Based Access Control Administrator
   (it creates role assignments for the managed identity), and Storage Blob Data Contributor on the
   state storage account. Narrow these once the setup is stable.
4. In GitHub, create an environment called `dev` and add the repository variables listed at the
   top of [.github/workflows/deploy.yml](../.github/workflows/deploy.yml). These are ids, not
   secrets.
5. Run the Deploy workflow by hand from the Actions tab. When it works, add `push` on `main` to it.

## 4. Check it

- Open the `web_url` and `api_url` outputs. `/health` on the API returns ok.
- The outside health check is off by default because it costs money and keeps the API awake. For a
  real launch, set `health_check_enabled = true`, then stop the API container app and wait for the
  alert email.
- Record the real monthly cost in the README.
- Emails about news need one copy of the API that never sleeps, because it looks for news every minute.
  Set the API's `min_replicas` to 1 for a real launch, and add the `SMTP_*`, `SITE_URL` and `EMAIL_SECRET`
  settings.
