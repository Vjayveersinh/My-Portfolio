# Secure Serverless Portfolio on AWS

[![Portfolio CI/CD](https://github.com/Vjayveersinh/My-Portfolio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Vjayveersinh/My-Portfolio/actions/workflows/ci.yml)
[Live portfolio](https://jayvihol-tech.com/) · [Release workflow](.github/workflows/ci.yml) · [Automated tests](tests/) · [Incident reports](#incident-reports)

I built and operate [jayvihol-tech.com](https://jayvihol-tech.com/), a portfolio with a private Amazon S3 origin, a serverless contact form and automated releases. I started with a public S3 website. As I added features, I changed how visitors reach the site, how the backend decides which messages to save and how I verify each release.

| Engineering question | My implementation | Evidence |
| --- | --- | --- |
| Can visitors bypass CloudFront? | I blocked public S3 access and restricted origin reads to my CloudFront distribution. | An anonymous request to S3 returned HTTP 403 while the public site returned 200. |
| What happens if bot verification fails? | Lambda checks the token, hostname and action before writing to DynamoDB. | [Contact form tests](tests/contact-form.test.cjs) and the [503 investigation](#incident-reports) |
| How do I know the right files went live? | GitHub Actions runs 15 tests, publishes five files and compares the public responses byte for byte with the release. | [Deployment workflow](.github/workflows/ci.yml) and [custom domain migration](https://github.com/Vjayveersinh/My-Portfolio/pull/5) |

## Architecture

The browser makes two separate requests. CloudFront delivers the website. When a visitor sends a message, JavaScript posts it directly to an API Gateway HTTP API in Canada Central.

```mermaid
flowchart TD
    B[Visitor browser] -. DNS lookup .-> DNS[Spaceship DNS]
    B -->|HTTPS| CF[CloudFront]
    ACM[ACM certificate] -. TLS .-> CF
    CF -->|Viewer request| FN[CloudFront Function]
    FN -->|www hostname| R[301 to root domain]
    FN -->|Primary hostname| CACHE[CloudFront cache]
    CACHE -->|Cache miss via OAC| S3[Private S3 origin]
    B -->|Get token| T[Cloudflare Turnstile]
    B -->|POST /contact with token| API[API Gateway]
    API --> L[Python Lambda]
    L -->|Read secret| P[SSM Parameter Store]
    P -. Decrypt .-> K[AWS KMS]
    L -->|Verify token| V[Cloudflare Siteverify]
    L -->|Verified messages only| DB[DynamoDB]
    L -. Logs .-> CW[CloudWatch]
    API -. Metrics .-> CW
```

### Website delivery and custom domain

- **Private origin.** I moved CloudFront from the S3 website endpoint to the S3 REST endpoint, enabled Block Public Access and removed anonymous read permissions. Origin Access Control (OAC) lets CloudFront sign requests to the bucket.
- **DNS and TLS.** Spaceship manages DNS for `jayvihol-tech.com` and `www.jayvihol-tech.com`. Both names point to CloudFront. The distribution uses an AWS Certificate Manager certificate in `us-east-1`. I retained the DNS validation records for renewal.
- **Redirects.** CloudFront redirects HTTP to HTTPS. A viewer-request function sends `www` visitors to the root domain with HTTP 301. I verified that [a project link with a tracking parameter](https://www.jayvihol-tech.com/revenue-leak.html?source=linkedin) kept its path and query string and returned 200 after the redirect.
- **Browser protections.** The CloudFront response policy sets Strict-Transport-Security, X-Content-Type-Options, X-Frame-Options and Referrer-Policy.

### Contact form

1. The [frontend](script.js) checks the fields, prevents duplicate clicks during submission and sends the message with a Turnstile token.
2. API Gateway forwards the request to Lambda. The Python handler checks the request size, JSON structure, field types and hidden spam-trap field.
3. Lambda uses Boto3 to retrieve a `SecureString` from Systems Manager Parameter Store. AWS KMS protects the secret at rest.
4. Lambda submits the token to Cloudflare Siteverify. It requires a successful response, an approved hostname and the `contact` action.
5. After verification, Lambda writes the message, a unique submission ID and a UTC timestamp to DynamoDB. The browser receives a JSON response.

The Lambda execution role allows the application to retrieve its secret, write contact records and publish logs. The release pipeline uses a separate IAM role.

<details>
<summary><strong>Input limits, browser permissions and error handling</strong></summary>

| Control | Implementation |
| --- | --- |
| Request | JSON object, maximum 16 KiB, unexpected fields rejected |
| Name, email and message | Name 2–80 characters, email up to 120, message 10–2,000 |
| Turnstile | Nonempty token up to 2,048 characters, verified on the server |
| API throttling | Configured rate of 1 request per second with a burst of 5 |
| CORS | Allowed HTTPS origins include the root domain, www and the original CloudFront hostname |
| Logging | Request IDs, verification outcomes and diagnostic errors. Message contents, tokens and secrets stay out of application logs. |

CORS controls browser access to the API. Lambda independently checks submissions, including requests made outside a browser.

| HTTP response | What the visitor experiences |
| --- | --- |
| 403 | Verification failed or the token was missing. The form prompts the visitor to verify again. |
| 429 | Too many requests. The visitor is asked to wait before retrying. |
| 503 | Verification is temporarily unavailable. The form keeps the draft for another attempt. |

</details>

## Automated releases

I use feature branches and pull requests to review changes. GitHub Actions validates feature pushes and pull requests. Only a push to `main` can start deployment, and validation must pass first.

```mermaid
flowchart TD
    A[Feature push or pull request] --> B[Syntax check and 15 tests]
    B -->|Pass| C[Review and merge]
    C --> D[Push to main]
    D --> E[Run checks again]
    E -->|Pass| F[Assume AWS role via OIDC]
    F --> G[Upload five files to S3]
    G --> H[Invalidate CloudFront and wait]
    H --> I[Compare live files with commit]
    B -->|Fail| X[Checks fail]
    E -->|Fail| X
    I -->|Mismatch| Y[Release needs investigation]
    I -->|Match| Z[Release verified]
```

**Authentication.** GitHub Actions uses OpenID Connect (OIDC) to obtain temporary AWS credentials. The IAM trust policy restricts access to this repository and its main branch. The workflow uses no permanent AWS access keys.

**Publishing.** The deployment uploads `revenue-leak.png`, `style.css`, `script.js`, `revenue-leak.html` and finally `myportfolio.html`. Uploading the homepage last reduces the chance that it references assets that have yet to arrive. The workflow does not delete S3 objects.

**Verification.** After CloudFront finishes invalidating the cached paths, the runner downloads all five files through `https://jayvihol-tech.com` and checks their contents against the commit. It also compares `/` with `myportfolio.html`. A mismatch fails the workflow after upload. Recovery is manual.

**Release history.** [PR #1](https://github.com/Vjayveersinh/My-Portfolio/pull/1) introduced frontend tests and CI. [PR #2](https://github.com/Vjayveersinh/My-Portfolio/pull/2) isolated AWS authentication testing. [PR #3](https://github.com/Vjayveersinh/My-Portfolio/pull/3) automated deployment. [PR #4](https://github.com/Vjayveersinh/My-Portfolio/pull/4) released the redesign and expanded the suite to 15 tests. [PR #5](https://github.com/Vjayveersinh/My-Portfolio/pull/5) moved release verification to the custom domain.

## Run the checks locally

From the repository root, use Node.js 24 to match the CI runner.

```powershell
node --check script.js
node --test
```

The first command parses the JavaScript without running it. The second runs both test files.

| Test suite | Coverage |
| --- | --- |
| [Website checks](tests/portfolio.test.cjs) | Required files, nonempty content, stylesheet and script references, form markup and Turnstile configuration |
| [Contact form checks](tests/contact-form.test.cjs) | HTTPS and offline behavior, token handling, spam trap, request payload, duplicate clicks and responses to 403, 429 and 503 |

The local tests exercise frontend behavior. I separately checked the live form using browser network responses, Lambda request logs, Cloudflare token validation analytics and DynamoDB records.

## Incident reports

### A valid visitor received HTTP 503

**Impact.** Visitors passed the on-screen Turnstile challenge, but the form rejected legitimate messages. Lambda reported successful invocations.

**Investigation.** I confirmed in browser developer tools that the request contained a token. CloudWatch logs showed that Siteverify returned HTTP 400 with `invalid-input-secret`. The encrypted parameter contained descriptive text alongside the secret.

**Resolution.** I corrected the stored value. Because Lambda reads it at runtime, the fix required no code deployment. I verified a successful submission in DynamoDB and confirmed that a missing token still produced HTTP 403.

**Operational lesson.** Lambda caught the exception and returned a controlled 503. The invocation completed normally even though the user could not send a message. I check API Gateway 5XX responses alongside Lambda errors when investigating failures.

### A contact request arrived without a token

I traced an HTTP 403 to a missing token in the outgoing request. I checked the JavaScript loaded in the browser, refreshed cached assets and confirmed that the next request included the token. The regression suite now covers missing tokens and the expected submission payload.

### A deliberate test failure stopped CI

I [introduced a failing test](https://github.com/Vjayveersinh/My-Portfolio/commit/706856d) on a feature branch and verified that GitHub Actions reported the failure. I then [reverted the change](https://github.com/Vjayveersinh/My-Portfolio/commit/952374b) and confirmed that the suite passed again. This tested failure detection and recovery before the change reached production.

## Operations and cost controls

- **Monitoring.** I use CloudWatch to review API request volume, latency, 4XX and 5XX responses, Lambda invocations, duration, errors, throttles and concurrency. Request IDs connect verification results with submission outcomes.
- **Cost controls.** CloudFront caching reduces origin requests. API throttling limits request bursts. AWS Budgets alerts me to actual and forecast spending.
- **Recovery.** For a faulty frontend release, revert the change through a pull request, merge after validation and verify the redeployed files. DNS, Lambda, API Gateway and CloudFront configuration changes made in their consoles require separate recovery steps.

## Next improvements

- Capture the AWS infrastructure in Terraform and version the backend and edge configuration alongside it.
- Add CloudWatch alarms for API failures and latency, with SNS notifications.
- Automate redirect and contact form smoke tests, then document and rehearse rollback.
- Introduce a Content Security Policy and a DynamoDB retention policy using time to live (TTL).

---

**Jayveersinh Vihol** · Shopify Engineer | AWS Cloud & DevOps

[Portfolio](https://jayvihol-tech.com/) · [LinkedIn](https://www.linkedin.com/in/jayveersinh-vihol-4855a31b7/) · [GitHub](https://github.com/Vjayveersinh)
