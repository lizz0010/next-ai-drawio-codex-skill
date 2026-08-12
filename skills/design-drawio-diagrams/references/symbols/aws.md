# AWS symbols

Use these verified built-in Draw.io stencil identifiers when the matching AWS service is requested:

| Service | Cell style fragment |
|---|---|
| Amazon EC2 | `shape=mxgraph.aws4.ec2` |
| AWS Lambda | `shape=mxgraph.aws4.lambda` |
| Amazon S3 | `shape=mxgraph.aws4.s3` |
| Amazon RDS | `shape=mxgraph.aws4.rds` |
| Amazon SQS | `shape=mxgraph.aws4.sqs` |
| Amazon SNS | `shape=mxgraph.aws4.sns` |
| Amazon API Gateway | `shape=mxgraph.aws4.api_gateway` |
| Elastic Load Balancing | `shape=mxgraph.aws4.elastic_load_balancing` |
| Amazon CloudWatch | `shape=mxgraph.aws4.cloudwatch` |
| Amazon VPC | `shape=mxgraph.aws4.vpc` |
| Amazon DynamoDB | `shape=mxgraph.aws4.dynamodb` |

Keep the official service name as the visible label. For an unknown service or a stencil that does not render in the active editor, use a generic rounded node or cylinder with that label. Never fetch or bundle an AWS icon asset at runtime.

Verification source: Draw.io's built-in `aws4.xml` stencil set. Draw.io registers the set name and lower-cased shape name, replacing spaces with underscores.
