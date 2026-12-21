module.exports = {
  "aws-assignment-01": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "AWS organizes cloud resources geographically for latency and resilience. What is the difference between a Region and an Availability Zone?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "The AWS CLI uses configure to store credentials and STS get-caller-identity to verify which account and user you are acting as."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Check that the AWS CLI is installed first, configure your default region and credentials, and confirm your caller identity before provisioning resources."
    },
    "solution": {
      "title": "Complete Solution — Setting Up Cloud Infrastructure on AWS",
      "overview": "Identify CloudNova's core AWS services and Edge Location concepts, inspect regional Availability Zones, verify and configure the AWS CLI, and confirm the active IAM caller identity using STS.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Identify AWS Services for CloudNova",
          "content": "Selected option: \"Compute: EC2 & Lambda · Storage: S3 · Containers: ECR & ECS/Fargate · Networking: VPC · Security: IAM · Monitoring: CloudWatch\"",
          "explanation": "EC2 and Lambda cover VM and serverless compute; S3 handles scalable object storage; ECR stores container images while ECS/Fargate runs them; VPC isolates network traffic; IAM governs identity and permissions; and CloudWatch provides logs, metrics, and alarms.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Select Region and Inspect Availability Zones",
          "commands": [
            "aws ec2 describe-availability-zones"
          ],
          "explanation": "Queries the EC2 API to list the Availability Zones available inside the default region (us-east-1) so CloudNova can plan multi-AZ deployment.",
          "expectedOutput": "us-east-1a (available)\nus-east-1b (available)\nus-east-1c (available)"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Understand AWS Edge Locations",
          "content": "Selected option: \"Edge Locations are globally distributed endpoints used by services such as Amazon CloudFront to cache and deliver content closer to end users with low latency.\"",
          "explanation": "Edge Locations are points of presence operated worldwide by AWS (used by CloudFront and Route 53) to reduce latency by serving cached content near end users rather than running databases or hosting VPCs.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Verify AWS CLI Installation",
          "commands": [
            "aws --version"
          ],
          "explanation": "Prints the installed AWS CLI v2 version along with the bundled Python version and platform architecture.",
          "expectedOutput": "aws-cli/2.17.30 Python/3.11.9 Linux/6.8.0 exe/x86_64"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Configure AWS CLI Credentials",
          "commands": [
            "aws configure"
          ],
          "explanation": "Configures the default CLI profile with an IAM Access Key ID, Secret Access Key, default region (us-east-1), and default output format (json).",
          "expectedOutput": "AWS Access Key ID [****************ABCD]: \nAWS Secret Access Key [****************WXYZ]: \nDefault region name [us-east-1]: us-east-1\nDefault output format [json]: json"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Verify Current AWS Identity",
          "commands": [
            "aws sts get-caller-identity"
          ],
          "explanation": "Calls AWS STS to return the UserId, 12-digit Account number, and IAM ARN currently bound to the CLI session without making any changes to resources.",
          "expectedOutput": "{\n  \"UserId\": \"AIDAEXAMPLE12345\",\n  \"Account\": \"123456789012\",\n  \"Arn\": \"arn:aws:iam::123456789012:user/cloudnova-devops\"\n}"
        }
      ],
      "verificationSteps": [
        "Both knowledge checks (task-1 and task-3) are recorded as complete.",
        "Availability Zones in us-east-1 are returned as available.",
        "AWS CLI version, configuration, and STS caller identity all succeed cleanly."
      ],
      "troubleshooting": [
        "Simulator command error: avoid chaining commands with &&, ||, ;, or pipes | because the virtual AWS CLI rejects shell control operators.",
        "Invalid subcommand: verify service names are lowercase (e.g., ec2, sts) and subcommands match exact AWS CLI hyphenated names.",
        "Task still incomplete: ensure aws configure was executed as its own command before moving on from task-5."
      ]
    }
  },
  "aws-assignment-02": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Using the AWS root account for daily development is a major security risk. How should access be structured instead?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "IAM groups organize user permissions, roles grant temporary credentials to AWS services, and policies define allowed actions."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Follow least-privilege by scoping policies to required ECR, ECS, and CloudWatch actions only, and enable MFA for human users."
    },
    "solution": {
      "title": "Complete Solution — Managing Secure Access with AWS IAM",
      "overview": "Create the CloudNova-Developers group and dev-alex user, write a least-privilege iam-policy.json for ECR authentication and S3 reads, create the cloudnova-ecs-role workload role, identify Docker/ECR/ECS/CloudWatch permissions, and enable MFA for dev-alex.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Understand IAM Core Concepts",
          "content": "Selected option: \"Users represent identities, Groups organize users, Policies are JSON permission documents, and Roles provide temporary credentials assumed by AWS services or workloads.\"",
          "explanation": "Users authenticate people/apps, Groups simplify attaching shared policies to multiple users, Policies encode fine-grained JSON permissions, and Roles issue short-lived STS credentials to services like ECS instead of static keys.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create IAM Group and Developer User",
          "commands": [
            "aws iam create-group --group-name CloudNova-Developers",
            "aws iam create-user --user-name dev-alex",
            "aws iam add-user-to-group --group-name CloudNova-Developers --user-name dev-alex"
          ],
          "explanation": "Creates the developer group, provisions the IAM user dev-alex, and assigns dev-alex to the group so permissions can be managed collectively rather than per user.",
          "expectedOutput": "{ \"Group\": { \"GroupName\": \"CloudNova-Developers\" } }\n{ \"User\": { \"UserName\": \"dev-alex\" } }\nAdded user to group CloudNova-Developers"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Create Least-Privilege IAM Policy",
          "content": "{\n  \"Version\": \"2012-10-17\",\n  \"Statement\": [\n    {\n      \"Sid\": \"AllowEcrAuthToken\",\n      \"Effect\": \"Allow\",\n      \"Action\": [\n        \"ecr:GetAuthorizationToken\"\n      ],\n      \"Resource\": \"*\"\n    },\n    {\n      \"Sid\": \"AllowCloudNovaS3Read\",\n      \"Effect\": \"Allow\",\n      \"Action\": [\n        \"s3:GetObject\"\n      ],\n      \"Resource\": \"arn:aws:s3:::cloudnova-app-storage/*\"\n    }\n  ]\n}",
          "explanation": "Follows least privilege with two explicit statements: ecr:GetAuthorizationToken requires Resource \"*\" in AWS IAM, while s3:GetObject is restricted strictly to objects inside cloudnova-app-storage without granting broad admin access.",
          "expectedOutput": "Least-privilege IAM policy JSON validated."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Create an IAM Role for AWS Workloads",
          "commands": [
            "aws iam create-role --role-name cloudnova-ecs-role --assume-role-policy-document file://trust.json"
          ],
          "explanation": "Creates an assumable IAM role backed by a trust policy document (trust.json) specifying which AWS service principal (such as ecs-tasks.amazonaws.com) is allowed to assume it.",
          "expectedOutput": "{ \"Role\": { \"RoleName\": \"cloudnova-ecs-role\" } }"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Identify ECR Permissions for Docker Workloads",
          "content": "Selected option: \"ecr:GetAuthorizationToken, ecr:BatchCheckLayerAvailability, ecr:GetDownloadUrlForLayer, ecr:BatchGetImage, ecr:PutImage, ecr:InitiateLayerUpload, ecr:UploadLayerPart, ecr:CompleteLayerUpload\"",
          "explanation": "Together these actions let Docker authenticate to ECR, check and download existing layers when pulling, and initiate/upload/complete/register image manifests when pushing.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Identify ECS and CloudWatch Logging Permissions",
          "content": "Selected option: \"ecsTaskExecutionRole permissions including logs:CreateLogStream and logs:PutLogEvents alongside ECR image pull access.\"",
          "explanation": "The ECS agent/Fargate control plane assumes the task execution role to pull container images from ECR and stream stdout/stderr logs into CloudWatch Logs.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Review Permissions and Enable MFA",
          "commands": [
            "aws iam enable-mfa-device --user-name dev-alex --serial-number arn:aws:iam::123456789012:mfa/dev-alex"
          ],
          "explanation": "Binds the virtual MFA device ARN to dev-alex. (In live AWS CLI you also supply --authentication-code1 and --authentication-code2 from an authenticator app.)",
          "expectedOutput": "MFA device enabled for IAM user"
        }
      ],
      "verificationSteps": [
        "All three IAM commands for group creation, user creation, and group membership completed.",
        "iam-policy.json passes JSON and schema validation with Version and non-empty Statement array.",
        "Workload role cloudnova-ecs-role is created and MFA is enabled for dev-alex.",
        "All three knowledge checks (task-1, task-5, task-6) are recorded."
      ],
      "troubleshooting": [
        "Invalid JSON error in iam-policy.json: check for trailing commas, missing double quotes, or misspelled keys (Version and Statement are case-sensitive).",
        "Missing task-2 completion: the evaluator requires all three flags—creating the group, creating the user, and adding the user to the group.",
        "Unsupported command error: run each IAM command separately with no && chaining."
      ]
    }
  },
  "aws-assignment-03": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Virtual servers in AWS run on Amazon EC2. What two choices define the compute size and operating system before launch?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "After launching an Ubuntu EC2 instance, you connect over SSH using your key pair and install Docker via the package manager."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Confirm the Docker service is enabled and running on the instance before pulling and mapping ports for the Nginx container."
    },
    "solution": {
      "title": "Complete Solution — Running CloudNova's Application on Amazon EC2",
      "overview": "Select a general-purpose t3.micro Ubuntu LTS instance, launch it and connect via SSH, install and enable Docker, pull and run Nginx as cloudnova-web on port 80, inspect status and logs, and complete the stop/start/stop/rm lifecycle.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Select EC2 Instance Type and Ubuntu AMI",
          "content": "Selected option: \"General-purpose `t3.micro` / `t2.micro` with an official Ubuntu LTS AMI.\"",
          "explanation": "t3.micro/t2.micro provide balanced CPU and memory at low cost for a lightweight Nginx container, and Ubuntu LTS offers long-term security updates and straightforward Docker installation.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Launch an EC2 Instance",
          "commands": [
            "aws ec2 run-instances --image-id ami-ubuntu-2404 --instance-type t3.micro --key-name cloudnova-key"
          ],
          "explanation": "Provisions a new EC2 virtual machine from the Ubuntu 24.04 AMI using the t3.micro instance type and associates the cloudnova-key SSH key pair.",
          "expectedOutput": "Instance i-0cloudnova01 (t3.micro) launched in us-east-1a — PublicIP: 54.120.10.25"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Connect to the Instance Using SSH",
          "commands": [
            "ssh -i cloudnova-key.pem ubuntu@54.120.10.25"
          ],
          "explanation": "Authenticates as the ubuntu user on the instance's public IP using the private key file (-i). On real workstations, run chmod 400 cloudnova-key.pem beforehand.",
          "expectedOutput": "Welcome to Ubuntu 24.04 LTS (GNU/Linux 6.8.0-1012-aws x86_64)\nubuntu@ip-10-0-1-25:~$"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Install and Enable Docker on Ubuntu",
          "commands": [
            "sudo apt update",
            "sudo apt install -y docker.io",
            "sudo systemctl enable docker"
          ],
          "explanation": "Refreshes the local package cache, installs Ubuntu's docker.io package automatically (-y), and configures the Docker service to launch on system boot.",
          "expectedOutput": "Reading package lists... Done\nSetting up docker.io ... Done\nSynchronizing state of docker.service... Created symlink."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Verify Docker and Pull Nginx",
          "commands": [
            "docker --version",
            "docker pull nginx"
          ],
          "explanation": "Confirms the Docker CLI binary is working and downloads the official nginx container image to the host.",
          "expectedOutput": "Docker version 27.3.1, build ce12230\nDownloaded newer image for nginx"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Run and Verify the Nginx Container",
          "commands": [
            "docker run -d -p 80:80 --name cloudnova-web nginx",
            "docker ps",
            "docker logs cloudnova-web"
          ],
          "explanation": "Starts nginx in detached mode (-d), publishes host port 80 to container port 80 (-p 80:80), names the container cloudnova-web, checks running containers with docker ps, and verifies startup output via docker logs.",
          "expectedOutput": "a1b2c3d4e5f6 (cloudnova-web listening on port 80)\nCONTAINER ID   IMAGE   STATUS         PORTS                NAMES\na1b2c3d4e5f6   nginx   Up 2 minutes   0.0.0.0:80->80/tcp   cloudnova-web\n/docker-entrypoint.sh: Configuration complete; ready for start up"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Manage Container Lifecycle",
          "commands": [
            "docker stop cloudnova-web",
            "docker start cloudnova-web",
            "docker stop cloudnova-web",
            "docker rm cloudnova-web"
          ],
          "explanation": "Stops the running container, starts it again to confirm persistence of the stopped container, stops it once more (required before removal without -f), and deletes the container with docker rm.",
          "expectedOutput": "cloudnova-web\ncloudnova-web\ncloudnova-web\ncloudnova-web"
        }
      ],
      "verificationSteps": [
        "EC2 instance launched with PublicIP 54.120.10.25 and SSH session established.",
        "Docker installed, enabled, and version verified.",
        "Nginx image pulled, container cloudnova-web run, inspected via ps and logs.",
        "Full lifecycle (stop, start, stop, rm) completed in sequence."
      ],
      "troubleshooting": [
        "task-7 stays incomplete if you run docker rm before stopping a second time: the simulator tracks stoppedWebFirst, startedWeb, stoppedWebSecond, and removedWeb in order.",
        "Real EC2 SSH timeout: ensure key permissions are restricted (chmod 400) and the instance Security Group allows inbound TCP port 22 from your IP.",
        "Port 80 unreachable externally on real AWS: Security Group must allow inbound TCP port 80 in addition to Docker's -p 80:80 mapping."
      ]
    }
  },
  "aws-assignment-04": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Cloud workloads need network isolation so databases aren't exposed to the public internet. How does AWS isolate networks?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "A VPC splits into public and private subnets, using an Internet Gateway for public traffic and a NAT Gateway for private outbound access."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Attach a route table pointing 0.0.0.0/0 to the Internet Gateway for public subnets, and restrict inbound ports with Security Groups."
    },
    "solution": {
      "title": "Complete Solution — Designing a Secure AWS Network for CloudNova",
      "overview": "Create vpc-cloudnova (10.0.0.0/16), public/private /24 subnets, Internet Gateway and public route table association, NAT Gateway and private route, cloudnova-web-sg with ports 22/80/443, and verify how Docker port mapping aligns with Security Groups.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Create CloudNova VPC",
          "commands": [
            "aws ec2 create-vpc --cidr-block 10.0.0.0/16"
          ],
          "explanation": "Creates an isolated virtual network with 65,536 private IPv4 addresses (10.0.0.0/16) as the foundation for CloudNova's subnets.",
          "expectedOutput": "{ \"Vpc\": { \"VpcId\": \"vpc-cloudnova\", \"CidrBlock\": \"10.0.0.0/16\" } }"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create Public and Private Subnets",
          "commands": [
            "aws ec2 create-subnet --vpc-id vpc-cloudnova --cidr-block 10.0.1.0/24",
            "aws ec2 create-subnet --vpc-id vpc-cloudnova --cidr-block 10.0.2.0/24"
          ],
          "explanation": "Carves out two non-overlapping /24 subnets: 10.0.1.0/24 for internet-facing resources and 10.0.2.0/24 for private application/database workloads.",
          "expectedOutput": "{ \"Subnet\": { \"State\": \"available\" } }\n{ \"Subnet\": { \"State\": \"available\" } }"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Create and Attach Internet Gateway",
          "commands": [
            "aws ec2 create-internet-gateway",
            "aws ec2 attach-internet-gateway --internet-gateway-id igw-cloudnova --vpc-id vpc-cloudnova"
          ],
          "explanation": "Creates an Internet Gateway and attaches it to vpc-cloudnova so internet-bound traffic can enter and exit the VPC.",
          "expectedOutput": "{ \"InternetGateway\": { \"InternetGatewayId\": \"igw-cloudnova\" } }\nAttached igw-cloudnova to vpc-cloudnova"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Configure Public Route Table",
          "commands": [
            "aws ec2 create-route --route-table-id rtb-public --destination-cidr-block 0.0.0.0/0 --gateway-id igw-cloudnova",
            "aws ec2 associate-route-table --route-table-id rtb-public --subnet-id subnet-public"
          ],
          "explanation": "Adds a default route pointing 0.0.0.0/0 to igw-cloudnova and associates rtb-public with subnet-public, making that subnet publicly routable.",
          "expectedOutput": "{ \"Return\": true }\n{ \"AssociationId\": \"rtbassoc-01\" }"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Configure NAT Gateway for Private Subnet",
          "commands": [
            "aws ec2 create-nat-gateway --subnet-id subnet-public",
            "aws ec2 create-route --route-table-id rtb-private --destination-cidr-block 0.0.0.0/0 --nat-gateway-id nat-cloudnova"
          ],
          "explanation": "Places the NAT Gateway inside subnet-public (where it can reach the IGW) and routes private outbound default traffic through it so private instances can pull packages/updates without accepting inbound internet connections.",
          "expectedOutput": "{ \"NatGateway\": { \"NatGatewayId\": \"nat-cloudnova\", \"State\": \"available\" } }\n{ \"Return\": true }"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Create Security Group and Inbound Rules",
          "commands": [
            "aws ec2 create-security-group --group-name cloudnova-web-sg --vpc-id vpc-cloudnova",
            "aws ec2 authorize-security-group-ingress --group-name cloudnova-web-sg --port 22",
            "aws ec2 authorize-security-group-ingress --group-name cloudnova-web-sg --port 80",
            "aws ec2 authorize-security-group-ingress --group-name cloudnova-web-sg --port 443"
          ],
          "explanation": "Creates a VPC Security Group and permits only SSH (22), HTTP (80), and HTTPS (443) inbound while leaving all other ports implicitly denied.",
          "expectedOutput": "{ \"GroupId\": \"sg-0cloudnovaweb\" }\n{ \"Return\": true }\n{ \"Return\": true }\n{ \"Return\": true }"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Verify Docker Networking on AWS",
          "content": "Selected option: \"Docker `-p 80:80` binds host port 80 on the EC2 ENI to container port 80; the EC2 Security Group must also allow inbound port 80 while blocking unused ports.\"",
          "explanation": "Docker port mapping forwards traffic arriving on the EC2 instance's network interface (ENI) to the container. The AWS Security Group filters traffic at the ENI boundary before Docker sees it.",
          "expectedOutput": "Correct answer recorded."
        }
      ],
      "verificationSteps": [
        "VPC vpc-cloudnova and both subnets (10.0.1.0/24 and 10.0.2.0/24) are created.",
        "Internet Gateway is attached and rtb-public routes 0.0.0.0/0 to it and is associated with subnet-public.",
        "NAT Gateway exists in subnet-public and rtb-private routes 0.0.0.0/0 to nat-cloudnova.",
        "Security Group cloudnova-web-sg allows only ports 22, 80, and 443; task-7 knowledge check passes."
      ],
      "troubleshooting": [
        "Missing NAT route in task-5: make sure the private route command includes nat-cloudnova so the simulator sets configuredPrivateRoute.",
        "Missing public/private subnet flag: include the exact CIDR blocks 10.0.1.0/24 and 10.0.2.0/24 in the create-subnet commands.",
        "Security Group check incomplete: execute three separate authorize-security-group-ingress commands—one each for 22, 80, and 443."
      ]
    }
  },
  "aws-assignment-05": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "ECS and EC2 instances need a private place inside AWS to pull your application's container images. Which service stores them?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "Amazon ECR provides private repositories, and Docker must log in with a temporary ECR authorization token before pushing."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Tag your local image with the full ECR repository URI before pushing, and review scan-on-push and lifecycle rules for cleanup."
    },
    "solution": {
      "title": "Complete Solution — Managing Docker Images with Amazon ECR",
      "overview": "Create the private cloudnova-app ECR repository, authenticate Docker, build and tag cloudnova-app:v1 with the ECR URI, push and verify the image in ECR, pull it back, and apply IAM/scanning/lifecycle best practices.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Understand Amazon ECR Features",
          "content": "Selected option: \"Private Docker/OCI image hosting, IAM-integrated access control, automated vulnerability scanning, and lifecycle policies to clean up old images.\"",
          "explanation": "Amazon ECR is AWS's fully managed private container registry integrated with IAM permissions, image vulnerability scanning, and automated lifecycle cleanup.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create Private ECR Repository",
          "commands": [
            "aws ecr create-repository --repository-name cloudnova-app"
          ],
          "explanation": "Provisions a private repository named cloudnova-app in us-east-1 and returns the repository URI used for tagging and pushing.",
          "expectedOutput": "{ \"repository\": { \"repositoryName\": \"cloudnova-app\", \"repositoryUri\": \"123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app\" } }"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Authenticate Docker with ECR",
          "commands": [
            "aws ecr get-login-password",
            "docker login 123456789012.dkr.ecr.us-east-1.amazonaws.com"
          ],
          "explanation": "Retrieves a short-lived ECR authorization token and authenticates Docker to the registry. In real AWS environments you pipe the password into docker login --username AWS --password-stdin; here pipes are disabled so the two commands run separately.",
          "expectedOutput": "SIMULATED_ECR_LOGIN_TOKEN\nLogin Succeeded (ECR)"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Build and Tag Docker Image for ECR",
          "commands": [
            "docker build -t cloudnova-app:v1 .",
            "docker tag cloudnova-app:v1 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1"
          ],
          "explanation": "Builds the local image tagged v1 and assigns the full ECR repository URI tag so Docker knows which remote registry and repository to push to.",
          "expectedOutput": "Successfully built cloudnova-app:v1\nTagged cloudnova-app:v1 as 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Push Image and Verify in ECR",
          "commands": [
            "docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1",
            "aws ecr describe-images --repository-name cloudnova-app"
          ],
          "explanation": "Uploads the image layers and manifest to ECR and queries the repository catalog to verify the v1 tag is stored.",
          "expectedOutput": "Pushed 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1 to ECR\n{ \"imageDetails\": [{ \"repositoryName\": \"cloudnova-app\", \"imageTags\": [\"v1\"] }] }"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Pull Image from ECR",
          "commands": [
            "docker pull 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1"
          ],
          "explanation": "Downloads the versioned image back from the private ECR repository to verify pull permissions and image availability.",
          "expectedOutput": "Downloaded newer image for 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Review ECR Security and Lifecycle Policies",
          "content": "Selected option: \"Restrict push/pull via IAM policies, enable scan-on-push for vulnerabilities, and attach lifecycle policies to expire untagged or older images.\"",
          "explanation": "Least-privilege IAM protects who can push/pull images, scan-on-push catches CVEs early before deployment, and lifecycle rules control storage costs by pruning unused images.",
          "expectedOutput": "Correct answer recorded."
        }
      ],
      "verificationSteps": [
        "Private repository cloudnova-app exists and Docker login succeeded.",
        "Image cloudnova-app:v1 was built, tagged, pushed, described, and pulled cleanly.",
        "Both ECR knowledge checks (task-1 and task-7) are completed."
      ],
      "troubleshooting": [
        "Pipe rejected error: do not use `aws ecr get-login-password | docker login ...` in this simulator—run both commands separately.",
        "task-6 not completing: ensure the pull command includes the `ecr` registry URI so the simulator sets pulledEcrImage.",
        "Real AWS token expired: ECR authorization tokens expire after 12 hours; rerun get-login-password when authentication fails."
      ]
    }
  },
  "aws-assignment-06": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Managing individual EC2 instances for containers adds operational overhead. How can AWS run containers serverlessly?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "ECS uses a cluster, a Task Definition (specifying image, ports, logs, and execution role), and a Service to maintain running Fargate tasks."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Ensure the Task Definition includes an execution role for pulling from ECR and writing logs before launching the Fargate service."
    },
    "solution": {
      "title": "Complete Solution — Deploying CloudNova's Application Using ECS and Fargate",
      "overview": "Create cloudnova-cluster, register cloudnova-task (256 CPU / 512 memory) referencing cloudnova-app:v1 in ECR, launch cloudnova-svc on AWS Fargate with desired count 2, verify healthy running tasks, and confirm core ECS and Fargate concepts.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Understand ECS Components",
          "content": "Selected option: \"Cluster: logical grouping of resources · Task Definition: container blueprint · Task: running instantiation · Service: maintains desired task count and networking.\"",
          "explanation": "ECS uses these four abstractions to decouple blueprint configuration (Task Definition) from runtime execution (Task) and continuous availability management (Service) inside a Cluster.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create ECS Cluster",
          "commands": [
            "aws ecs create-cluster --cluster-name cloudnova-cluster"
          ],
          "explanation": "Creates the logical ECS cluster where CloudNova's Fargate services and tasks are scheduled.",
          "expectedOutput": "{ \"cluster\": { \"clusterName\": \"cloudnova-cluster\", \"status\": \"ACTIVE\" } }"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Register ECS Task Definition",
          "commands": [
            "aws ecs register-task-definition --family cloudnova-task --cpu 256 --memory 512 --image 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1"
          ],
          "explanation": "Registers revision 1 of the cloudnova-task blueprint allocating 256 CPU units (0.25 vCPU) and 512 MiB memory for the ECR image cloudnova-app:v1.",
          "expectedOutput": "{ \"taskDefinition\": { \"family\": \"cloudnova-task\", \"revision\": 1, \"cpu\": \"256\", \"memory\": \"512\" } }"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Configure Ports, Env, Logs, and Execution Role",
          "content": "Selected option: \"It allows the ECS agent/Fargate to pull container images from ECR and publish container logs to CloudWatch Logs.\"",
          "explanation": "The executionRoleArn grants the ECS/Fargate infrastructure layer rights to authenticate to private ECR registries and push container logs via the awslogs driver.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Deploy ECS Service with AWS Fargate",
          "commands": [
            "aws ecs create-service --cluster cloudnova-cluster --service-name cloudnova-svc --task-definition cloudnova-task --desired-count 2 --launch-type FARGATE"
          ],
          "explanation": "Launches cloudnova-svc on serverless AWS Fargate compute, instructing ECS to continuously run 2 copies of cloudnova-task.",
          "expectedOutput": "{ \"service\": { \"serviceName\": \"cloudnova-svc\", \"launchType\": \"FARGATE\", \"desiredCount\": 2, \"status\": \"ACTIVE\" } }"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Verify Running Fargate Tasks",
          "commands": [
            "aws ecs describe-tasks --cluster cloudnova-cluster"
          ],
          "explanation": "Retrieves runtime status and health details for tasks running inside cloudnova-cluster.",
          "expectedOutput": "{ \"tasks\": [{ \"taskArn\": \"arn:aws:ecs:us-east-1:123456789012:task/cloudnova-cluster/a1b2c3\", \"lastStatus\": \"RUNNING\", \"healthStatus\": \"HEALTHY\" }] }"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Compare ECS on EC2 vs AWS Fargate",
          "content": "Selected option: \"With ECS on EC2 you manage and scale the underlying EC2 instances; with AWS Fargate AWS manages the serverless container infrastructure so you only configure tasks and services.\"",
          "explanation": "Fargate eliminates EC2 capacity planning, AMI patching, and Docker daemon upgrades at the trade-off of slightly higher per-vCPU/GB pricing compared to heavily utilized EC2 instances.",
          "expectedOutput": "Correct answer recorded."
        }
      ],
      "verificationSteps": [
        "Cluster cloudnova-cluster is ACTIVE and task definition cloudnova-task revision 1 is registered.",
        "Service cloudnova-svc is ACTIVE with launchType FARGATE and desiredCount 2.",
        "Task description confirms RUNNING and HEALTHY status.",
        "All three ECS/Fargate knowledge checks (task-1, task-4, task-7) pass."
      ],
      "troubleshooting": [
        "In real AWS CLI, register-task-definition takes --container-definitions JSON (and --execution-role-arn, --network-mode awsvpc, --requires-compatibilities FARGATE); this simulator accepts the simplified flag syntax shown above.",
        "Fargate task stuck in PENDING in production: check executionRoleArn permissions for ECR pull, subnet routing to ECR/NAT, and Security Group outbound rules.",
        "Wrong desired count or launch type: verify --launch-type FARGATE is uppercase as specified."
      ]
    }
  },
  "aws-assignment-07": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Once a container service is running in production, you need visibility into crashes and traffic spikes. Where do container logs go?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "CloudWatch Logs captures ECS container output, health checks detect unhealthy tasks, and Application Auto Scaling adjusts task counts."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Inspect the CloudWatch log stream for startup errors first when troubleshooting a failing task, then verify health check paths and scaling policies."
    },
    "solution": {
      "title": "Complete Solution — Monitoring and Managing CloudNova's Production Application",
      "overview": "Inspect CloudWatch log groups, log events, and ECS CPUUtilization metrics, understand health check replacement and production best practices, scale cloudnova-svc to 4 tasks, troubleshoot via task status and logs, and complete the v2 ECR → ECS → CloudWatch verification flow.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Configure CloudWatch Logs for ECS",
          "commands": [
            "aws logs describe-log-groups"
          ],
          "explanation": "Lists all CloudWatch log groups in the account to confirm /ecs/cloudnova-task is configured for centralized ECS logging.",
          "expectedOutput": "{ \"logGroups\": [{ \"logGroupName\": \"/ecs/cloudnova-task\" }, { \"logGroupName\": \"/aws/lambda/cloudnova-image-processor\" }] }"
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Inspect Log Streams and Service Metrics",
          "commands": [
            "aws logs get-log-events --log-group-name /ecs/cloudnova-task",
            "aws cloudwatch get-metric-statistics --namespace AWS/ECS --metric-name CPUUtilization"
          ],
          "explanation": "Fetches recent application log lines from /ecs/cloudnova-task and retrieves average CPU utilization datapoints from the AWS/ECS CloudWatch namespace.",
          "expectedOutput": "2026-12-15T22:00:00Z INFO Application started and healthy on port 3000\n{ \"Label\": \"CPUUtilization\", \"Datapoints\": [{ \"Average\": 24.5, \"Unit\": \"Percent\" }] }"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Understand Container Health Checks",
          "content": "Selected option: \"ECS marks the task as UNHEALTHY, stops it, and launches a replacement healthy task to maintain desired count.\"",
          "explanation": "Automated task replacement is how ECS keeps services resilient without manual intervention when an application hangs or fails health probes.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Configure ECS Service Auto Scaling",
          "commands": [
            "aws ecs update-service --cluster cloudnova-cluster --service cloudnova-svc --desired-count 4"
          ],
          "explanation": "Updates the ECS service desired count to 4 so Fargate runs four task replicas to handle higher traffic. (In production, Application Auto Scaling policies dynamically trigger this change from CloudWatch alarms.)",
          "expectedOutput": "{ \"service\": { \"serviceName\": \"cloudnova-svc\", \"desiredCount\": 4, \"status\": \"ACTIVE\" } }"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Review Production Deployment Best Practices",
          "content": "Selected option: \"Use immutable versioned image tags, private ECR repositories, least-privilege IAM roles, health checks, CloudWatch monitoring, and tested rollback procedures.\"",
          "explanation": "Immutable tags guarantee reproducible rollouts and fast rollbacks, while least-privilege IAM, private registries, health checks, and monitoring minimize blast radius and detection time.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Troubleshoot Application Failure via Logs",
          "commands": [
            "aws ecs describe-tasks --cluster cloudnova-cluster",
            "aws logs get-log-events --log-group-name /ecs/cloudnova-task"
          ],
          "explanation": "Pairs ECS task state inspection (checking lastStatus and healthStatus) with application log retrieval to diagnose failures from both platform and application perspectives.",
          "expectedOutput": "{ \"tasks\": [{ \"taskArn\": \"arn:aws:ecs:us-east-1:123456789012:task/cloudnova-cluster/a1b2c3\", \"lastStatus\": \"RUNNING\", \"healthStatus\": \"HEALTHY\" }] }\n2026-12-15T22:00:00Z INFO Application started and healthy on port 3000"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Complete End-to-End CloudNova Deployment",
          "commands": [
            "docker build -t cloudnova-prod:v2 .",
            "docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v2",
            "aws ecs describe-tasks --cluster cloudnova-cluster",
            "aws logs get-log-events --log-group-name /ecs/cloudnova-task"
          ],
          "explanation": "Demonstrates the complete release verification loop: build a versioned v2 image, push it to ECR, confirm ECS Fargate tasks are healthy, and inspect CloudWatch logs after rollout.",
          "expectedOutput": "Successfully built cloudnova-prod:v2\nPushed 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v2 to ECR\n{ \"tasks\": [{ \"taskArn\": \"arn:aws:ecs:us-east-1:123456789012:task/cloudnova-cluster/a1b2c3\", \"lastStatus\": \"RUNNING\", \"healthStatus\": \"HEALTHY\" }] }\n2026-12-15T22:00:00Z INFO Application started and healthy on port 3000"
        }
      ],
      "verificationSteps": [
        "CloudWatch log group /ecs/cloudnova-task, log events, and CPUUtilization metrics were inspected.",
        "Service cloudnova-svc scaled to desiredCount 4.",
        "Both health check and production best-practice knowledge checks pass.",
        "End-to-end v2 build, push, task check, and log check completed cleanly."
      ],
      "troubleshooting": [
        "Note on task-7 build/push tags: in real Docker/ECR workflows you would run docker tag cloudnova-prod:v2 <ecr-uri>:v2 before pushing; the simulator accepts the push command directly.",
        "task-6 and task-7 share some simulator flags (describedEcsTasks, gotLogEvents); make sure you also build and push in task-7 so all four flags required by task-7 are set.",
        "Real AWS CloudWatch get-metric-statistics also requires --start-time, --end-time, --period, and --statistics arguments."
      ]
    }
  },
  "aws-assignment-08": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Object storage works differently from a traditional filesystem. How does Amazon S3 identify and organize stored files?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "S3 stores objects inside globally unique buckets using key prefixes, storage classes, bucket policies, versioning, and lifecycle rules."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Use logical key prefixes for organization, match storage classes to access frequency, and enable versioning before adding lifecycle transitions."
    },
    "solution": {
      "title": "Complete Solution — Managing CloudNova's Application Files with Amazon S3",
      "overview": "Create cloudnova-app-storage, organize logo/terms/db files under images/, documents/, and backups/ prefixes, upload/download/list profile.jpg, select proper S3 storage classes, author s3-bucket-policy.json, and enable versioning, lifecycle rules, and static website hosting.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Understand S3 Buckets, Objects, Keys, and Metadata",
          "content": "Selected option: \"Buckets are globally uniquely named regional containers; each Object contains its file Data, a unique Key (path/name), and Metadata such as content type and size.\"",
          "explanation": "Every S3 bucket name must be unique across all AWS accounts globally, while physically residing in a chosen region. Inside, each object is stored by its unique Key along with raw Data and key-value Metadata.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create an S3 Bucket",
          "commands": [
            "aws s3 mb s3://cloudnova-app-storage"
          ],
          "explanation": "Creates the cloudnova-app-storage bucket using the high-level aws s3 mb (make bucket) command.",
          "expectedOutput": "make_bucket: cloudnova-app-storage"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Organize Files Using Logical Prefixes",
          "commands": [
            "aws s3 cp logo.png s3://cloudnova-app-storage/images/logo.png",
            "aws s3 cp terms.pdf s3://cloudnova-app-storage/documents/terms.pdf",
            "aws s3 cp db.sql s3://cloudnova-app-storage/backups/db.sql"
          ],
          "explanation": "Uses slash-delimited object keys (images/, documents/, backups/) to logically separate static media, legal documents, and database backups for easier permissions and lifecycle rules.",
          "expectedOutput": "upload/download completed\nupload/download completed\nupload/download completed"
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Upload, Download, and List Objects",
          "commands": [
            "aws s3 cp profile.jpg s3://cloudnova-app-storage/images/profile.jpg",
            "aws s3 cp s3://cloudnova-app-storage/images/profile.jpg ./profile.jpg",
            "aws s3 ls s3://cloudnova-app-storage/"
          ],
          "explanation": "Uploads profile.jpg into images/, downloads it back to the local directory (./profile.jpg), and lists top-level prefixes in the bucket.",
          "expectedOutput": "upload/download completed\nupload/download completed\n                           PRE backups/\n                           PRE documents/\n                           PRE images/"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Select Appropriate S3 Storage Classes",
          "content": "Selected option: \"S3 Standard for frequently accessed active images, and S3 Glacier Flexible Retrieval / Glacier Deep Archive for long-term archival backups.\"",
          "explanation": "S3 Standard provides millisecond latency and high durability for active user assets, while Glacier tiers sharply reduce storage costs for infrequently retrieved compliance backups.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Configure Bucket Policy and Enable Versioning",
          "content": "{\n  \"Version\": \"2012-10-17\",\n  \"Statement\": [\n    {\n      \"Sid\": \"AllowCloudNovaObjectRead\",\n      \"Effect\": \"Allow\",\n      \"Principal\": {\n        \"AWS\": \"arn:aws:iam::123456789012:role/cloudnova-ecs-role\"\n      },\n      \"Action\": \"s3:GetObject\",\n      \"Resource\": \"arn:aws:s3:::cloudnova-app-storage/*\"\n    }\n  ]\n}",
          "explanation": "Grants least-privilege read access (s3:GetObject) exclusively to CloudNova's workload role on objects inside cloudnova-app-storage/*, keeping Block Public Access principles intact rather than opening the bucket publicly.",
          "expectedOutput": "S3 bucket policy JSON validated."
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Enable Versioning, Lifecycle Transition, and Static Hosting",
          "commands": [
            "aws s3api put-bucket-versioning --bucket cloudnova-app-storage --versioning-configuration Status=Enabled",
            "aws s3api put-bucket-lifecycle-configuration --bucket cloudnova-app-storage",
            "aws s3 website s3://cloudnova-app-storage --index-document index.html"
          ],
          "explanation": "Enables object versioning to protect against accidental deletions, attaches a lifecycle transition policy (in real AWS you pass --lifecycle-configuration JSON), and configures static website hosting with index.html.",
          "expectedOutput": "Bucket versioning enabled\nLifecycle transition rule configured\nConfigured static website hosting (index.html)"
        }
      ],
      "verificationSteps": [
        "Bucket cloudnova-app-storage exists with images/, documents/, and backups/ prefixes.",
        "profile.jpg upload/download and bucket listing succeeded.",
        "s3-bucket-policy.json passes validation with Version, Statement, s3:GetObject, and bucket object ARN.",
        "Versioning, lifecycle configuration, and static website hosting are all enabled; both knowledge checks pass."
      ],
      "troubleshooting": [
        "Download check fails in task-4: include `./` explicitly in the destination (`./profile.jpg`) so the simulator matches `s3://cloudnova-app-storage/images/profile.jpg ./`.",
        "Bucket policy validation fails: make sure the file is valid JSON, includes Version and a Statement array, and contains the exact action string `s3:GetObject`.",
        "In production AWS, always keep Block Public Access enabled and serve private S3 static websites via CloudFront Origin Access Control (OAC) instead of public bucket policies."
      ]
    }
  },
  "aws-assignment-09": {
    "hint_1": {
      "title": "Hint 1 — Basic Direction",
      "text": "Event-driven tasks like processing uploaded files don't need a server running 24/7. How does serverless compute handle them?"
    },
    "hint_2": {
      "title": "Hint 2 — Concept Guidance",
      "text": "AWS Lambda executes a Python handler function in response to triggers like S3 events, using an IAM execution role and environment variables."
    },
    "hint_3": {
      "title": "Hint 3 — Guided Steps",
      "text": "Grant the Lambda role only the permissions it needs, inspect CloudWatch logs after a test invocation, and keep execution limits in mind."
    },
    "solution": {
      "title": "Complete Solution — Automating CloudNova's Workflows with AWS Lambda",
      "overview": "Create cloudnova-image-processor on Python 3.12, write lambda_function.py reading BUCKET_NAME via os.environ.get and logging with logging, invoke it, grant S3 invoke permission, set ENVIRONMENT and BUCKET_NAME variables, inspect CloudWatch logs, and compare Lambda with EC2.",
      "tasks": [
        {
          "taskId": "task-1",
          "title": "Task 1 — Understand Serverless Computing",
          "content": "Selected option: \"AWS manages the underlying servers, scaling, and runtime; your code executes in response to events and you pay based on requests and execution duration.\"",
          "explanation": "Serverless removes server administration and idle compute costs by executing code on demand inside AWS-managed microVMs that scale automatically with event volume.",
          "expectedOutput": "Correct answer recorded."
        },
        {
          "taskId": "task-2",
          "title": "Task 2 — Create Python Lambda Function",
          "commands": [
            "aws lambda create-function --function-name cloudnova-image-processor --runtime python3.12 --handler lambda_function.lambda_handler --role arn:aws:iam::123456789012:role/lambda-s3-role"
          ],
          "explanation": "Registers the cloudnova-image-processor function using Python 3.12, maps execution to lambda_handler in lambda_function.py, and attaches the lambda-s3-role execution role.",
          "expectedOutput": "{ \"FunctionName\": \"cloudnova-image-processor\", \"Runtime\": \"python3.12\", \"State\": \"Active\" }"
        },
        {
          "taskId": "task-3",
          "title": "Task 3 — Write Python Lambda Handler",
          "content": "import json\nimport logging\nimport os\n\nlogger = logging.getLogger()\nlogger.setLevel(logging.INFO)\n\n\ndef lambda_handler(event, context):\n    bucket_name = os.environ.get(\"BUCKET_NAME\", \"cloudnova-app-storage\")\n    environment = os.environ.get(\"ENVIRONMENT\", \"development\")\n    logger.info(\"Processing event in %s for bucket %s\", environment, bucket_name)\n    logger.info(\"Event payload: %s\", json.dumps(event))\n\n    return {\n        \"statusCode\": 200,\n        \"body\": json.dumps({\n            \"message\": \"Image processed successfully\",\n            \"bucket\": bucket_name,\n            \"environment\": environment,\n        }),\n    }\n",
          "explanation": "Defines the required lambda_handler(event, context) entrypoint, reads BUCKET_NAME and ENVIRONMENT safely with os.environ.get, logs structured messages via Python's logging module (captured by CloudWatch Logs), and returns HTTP statusCode 200.",
          "expectedOutput": "Python Lambda handler validated and saved."
        },
        {
          "taskId": "task-4",
          "title": "Task 4 — Test Lambda Function and Explore Event Sources",
          "commands": [
            "aws lambda invoke --function-name cloudnova-image-processor out.json"
          ],
          "explanation": "Executes the $LATEST version of cloudnova-image-processor synchronously and saves the returned JSON response into out.json.",
          "expectedOutput": "{ \"StatusCode\": 200, \"ExecutedVersion\": \"$LATEST\" }"
        },
        {
          "taskId": "task-5",
          "title": "Task 5 — Configure S3 Event Trigger and Least-Privilege Permissions",
          "commands": [
            "aws lambda add-permission --function-name cloudnova-image-processor --principal s3.amazonaws.com --action lambda:InvokeFunction"
          ],
          "explanation": "Adds a resource-based policy statement authorizing Amazon S3 to invoke the Lambda function automatically when objects are uploaded. (In production AWS, also include --statement-id and --source-arn scoped to your specific bucket.)",
          "expectedOutput": "{ \"Statement\": \"s3.amazonaws.com granted lambda:InvokeFunction\" }"
        },
        {
          "taskId": "task-6",
          "title": "Task 6 — Configure Environment Variables and Inspect Logs",
          "commands": [
            "aws lambda update-function-configuration --function-name cloudnova-image-processor --environment Variables={ENVIRONMENT=production,BUCKET_NAME=cloudnova-app-storage}",
            "aws logs get-log-events --log-group-name /aws/lambda/cloudnova-image-processor"
          ],
          "explanation": "Injects ENVIRONMENT and BUCKET_NAME as runtime environment variables without redeploying code, then reads function logs from its dedicated CloudWatch log group.",
          "expectedOutput": "{ \"FunctionName\": \"cloudnova-image-processor\", \"Environment\": { \"Variables\": { \"ENVIRONMENT\": \"production\", \"BUCKET_NAME\": \"cloudnova-app-storage\" } } }\n2026-12-15T22:00:00Z INFO Application started and healthy on port 3000"
        },
        {
          "taskId": "task-7",
          "title": "Task 7 — Compare Lambda Scaling, Limits, and EC2",
          "content": "Selected option: \"Choose EC2 for continuously running stateful/custom workloads where you manage instances; choose Lambda for short-lived event-driven tasks with automatic scaling.\"",
          "explanation": "Lambda excels at event-driven bursts within its runtime limits (up to 15-minute timeout, bounded memory/concurrency), whereas EC2 fits persistent servers, custom OS/kernel needs, and predictable steady-state compute.",
          "expectedOutput": "Correct answer recorded."
        }
      ],
      "verificationSteps": [
        "Function cloudnova-image-processor is created on python3.12 and lambda_function.py passes validation.",
        "Invocation returns StatusCode 200 and S3 holds lambda:InvokeFunction permission.",
        "ENVIRONMENT=production and BUCKET_NAME=cloudnova-app-storage are configured and CloudWatch logs were inspected.",
        "Both serverless knowledge checks (task-1 and task-7) pass."
      ],
      "troubleshooting": [
        "lambda_function.py rejected: ensure the file explicitly contains `def lambda_handler` and `200` in the returned statusCode dictionary.",
        "In live AWS CLI, create-function also requires --zip-file fileb://function.zip (or --code) containing lambda_function.py.",
        "Always restrict S3 trigger permissions in production with --source-arn arn:aws:s3:::cloudnova-app-storage to prevent confused-deputy invocations from other buckets."
      ]
    }
  }
};
