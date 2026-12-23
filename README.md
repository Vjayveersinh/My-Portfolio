# Secure Serverless Portfolio on AWS

A cloud-native portfolio website featuring private S3 storage,
CloudFront content delivery, a serverless contact API, bot protection,
encrypted secret management and operational monitoring.

## Live Website

[View Portfolio](https://dc61g20ci9ox4.cloudfront.net/)

## Project Overview

I initially built this project as a static website hosted on Amazon S3
and distributed through Amazon CloudFront.

I subsequently expanded the architecture to implement a serverless
backend, strengthen infrastructure security, protect the contact
form against automated abuse and improve operational visibility.

The project provided hands-on experience with cloud architecture,
application security, API integration and production troubleshooting.

## Technology Stack

| Service | Purpose |
|---|---|
| Amazon S3 | Private website storage |
| Amazon CloudFront | Content delivery and HTTPS |
| Origin Access Control | Restricted S3 origin access |
| Amazon API Gateway | HTTP API management |
| AWS Lambda | Serverless backend processing |
| Amazon DynamoDB | Contact submission storage |
| AWS IAM | Least-privilege access management |
| AWS Systems Manager | Encrypted secret storage |
| AWS KMS | Secret encryption |
| Amazon CloudWatch | Logging and monitoring |
| AWS Budgets | Cost monitoring |
| Cloudflare Turnstile | Bot protection |
| Python and Boto3 | Backend development |
| HTML, CSS and JavaScript | Frontend development |

## Architecture

```mermaid
flowchart TD
    A[Website Visitor] -->|HTTPS| B[Amazon CloudFront]
    B -->|OAC| C[Private S3 Bucket]

    A --> D[Contact Form]
    D --> E[Cloudflare Turnstile]
    E -->|Verification Token| D

    D -->|HTTPS POST| F[API Gateway]
    F --> G[AWS Lambda]

    G --> H[SSM Parameter Store]
    H --> I[AWS KMS]

    G -->|Token Verification| J[Cloudflare Siteverify]
    G -->|Validated Submission| K[DynamoDB]

    G --> L[CloudWatch Logs]
    F --> M[CloudWatch Metrics]

    N[AWS IAM] -.-> G
```

## Infrastructure Security

### Private S3 Origin

Migrated from a publicly accessible S3 website endpoint to
a private S3 origin protected by CloudFront Origin Access Control.

- Enabled S3 Block Public Access.
- Removed anonymous public-read permissions.
- Restricted bucket access to the authorized CloudFront distribution.
- Configured CloudFront to use the S3 REST endpoint.
- Verified anonymous direct S3 access returns HTTP 403.
- Verified CloudFront continues serving the website successfully.

### HTTPS and Security Headers

Configured HTTP-to-HTTPS redirection and applied CloudFront's
managed security headers policy.

Implemented headers include:

- Strict-Transport-Security
- X-Content-Type-Options
- X-Frame-Options
- Referrer-Policy

### IAM Least Privilege

Reduced Lambda execution permissions to the operations required
for application functionality.

- DynamoDB write permissions.
- Parameter Store secret retrieval.
- CloudWatch logging permissions.

## Serverless Contact Form

The contact form uses an API Gateway HTTP API integrated with
a Python Lambda function.

### Request Processing

1. The visitor completes the contact form.
2. Cloudflare Turnstile generates a verification token.
3. JavaScript submits the request to API Gateway.
4. Lambda validates the request and input fields.
5. Lambda retrieves the encrypted Turnstile secret.
6. Cloudflare verifies the submitted token.
7. Lambda validates the expected hostname and action.
8. Verified submissions are stored in DynamoDB.
9. The API returns a JSON response.

## Application Security Controls

| Control | Implementation |
|---|---|
| Request size | Maximum 16 KB |
| Name validation | 2–80 characters |
| Email validation | Maximum 120 characters |
| Message validation | 10–2,000 characters |
| Unexpected fields | Rejected |
| Invalid JSON | Rejected |
| Honeypot protection | Enabled |
| Server-side bot verification | Enabled |
| API throttling | 1 request per second |
| Burst limit | 5 requests |
| CORS | Restricted to portfolio origin |
| Duplicate submission prevention | Enabled |
| Secret encryption | AWS KMS |
| Unique submission identifiers | UUID |
| Submission timestamps | UTC |

## Secret Management

Cloudflare Turnstile credentials are managed using AWS Systems
Manager Parameter Store.

The secret is stored as a SecureString encrypted with an
AWS-managed KMS key.

Lambda retrieves the secret at runtime using Boto3 and
restricted IAM permissions.

Secret values are excluded from frontend source code,
application logs and DynamoDB submission records.

## Monitoring and Observability

### AWS Lambda

- Invocations
- Execution duration
- Error count
- Success rate
- Throttled requests
- Concurrent executions

### API Gateway

- Request count
- Average latency
- HTTP 4XX errors
- HTTP 5XX errors

### Application Logging

Implemented diagnostic logging for:

- Cloudflare verification errors.
- HTTP response status codes.
- Lambda request identifiers.
- DynamoDB write failures.
- Successful contact submissions.

Application logging avoids recording contact message contents,
secret keys and verification tokens.

## Real-World Troubleshooting

### Incident 1 — Contact Form Returning HTTP 503

#### Impact

Legitimate contact form submissions failed following the
Cloudflare Turnstile integration.

#### Investigation

- Inspected API requests using Chrome DevTools.
- Confirmed client-side token generation.
- Verified the outgoing request payload.
- Reviewed Lambda execution metrics.
- Investigated CloudWatch logs.
- Enhanced backend diagnostic logging.

#### Root Cause

Cloudflare returned HTTP 400 with an invalid-input-secret error.

The encrypted Parameter Store value contained additional
descriptive text alongside the secret key.

#### Resolution

Corrected the stored secret value and repeated end-to-end
testing without redeploying Lambda.

#### Outcome

Contact form functionality was restored and successful
DynamoDB persistence was verified.

### Incident 2 — API Failure Despite Successful Lambda Execution

#### Investigation

Lambda monitoring reported successful executions while users
received HTTP 503 responses.

#### Root Cause

The Lambda function handled verification exceptions internally
and returned controlled HTTP error responses.

#### Learning

Application-level HTTP errors and Lambda execution errors
must be monitored independently.

### Incident 3 — Missing Verification Token

#### Investigation

An API request returned HTTP 403 because the verification
token was missing from the request payload.

#### Resolution

Inspected the loaded JavaScript, refreshed cached resources,
verified token generation and confirmed the updated request
payload contained the verification token.

## Security Testing

| Test | Result |
|---|---|
| CloudFront website access | Passed |
| Direct anonymous S3 access blocked | Passed |
| HTTPS website access | Passed |
| Security header inspection | Passed |
| Encrypted secret retrieval | Passed |
| Turnstile widget rendering | Passed |
| Verification token generation | Passed |
| Server-side verification | Passed |
| Valid contact submission | Passed |
| DynamoDB record creation | Passed |
| Missing-token rejection | Passed |

## Cost Management

- Serverless architecture with usage-based pricing.
- CloudFront caching to reduce unnecessary origin requests.
- AWS Budgets for cost monitoring.
- Actual and forecasted spending alerts.
- API throttling to help limit excessive requests.

## CI/CD Implementation

Currently implementing a GitHub Actions pipeline with:

- Feature branch development.
- Pull request validation.
- Automated JavaScript testing.
- AWS authentication using OpenID Connect.
- Least-privilege deployment permissions.
- Automated S3 deployment.
- CloudFront cache invalidation.
- Post-deployment verification.

## Future Improvements

- Infrastructure as Code using Terraform.
- Automated CloudWatch alarms.
- Content Security Policy enforcement.
- Custom domain and AWS Certificate Manager.
- Automated security regression testing.
- DynamoDB data retention using TTL.
- Deployment rollback procedures.

## Key Skills Demonstrated

- AWS cloud architecture
- Serverless application development
- Cloud infrastructure security
- Identity and access management
- API development and integration
- Secret management
- Incident investigation
- Root cause analysis
- Monitoring and observability
- Git version control
- Cost optimization

## Author

**Jayveersinh Vihol**

Application Support | Cloud Engineering | AWS | E-commerce

- [Portfolio](https://dc61g20ci9ox4.cloudfront.net/)
- [LinkedIn](https://www.linkedin.com/in/jayveersinh-vihol-4855a31b7/)
- [GitHub](https://github.com/Vjayveersinh)