/**
 * DevOps Learning Platform — 9 Practical AWS Assignments (CloudNova)
 * Authoritative CloudNova content preserved (completion-based validation, no scoring).
 */

const AWS_ASSIGNMENTS = [
  {
    id: "aws-assignment-01",
    number: "01",
    title: "Assignment 01 — Setting Up Cloud Infrastructure on AWS",
    shortTitle: "Setting Up Cloud Infrastructure on AWS",
    level: "Beginner",
    subtopicNumber: "01",
    subtopicId: "aws-01",
    subtopicTitle: "AWS Fundamentals",
    scenario:
      "CloudNova is preparing to migrate its application infrastructure from locally managed servers to AWS. The development team needs to understand AWS services, select an appropriate AWS Region, and establish command-line access to manage cloud resources.\n\nYou have been assigned to explore AWS and prepare the company's initial cloud environment.",
    objective:
      "Understand AWS cloud infrastructure and service categories, identify services for CloudNova, explore Regions, Availability Zones, and Edge Locations, and install/configure/verify the AWS CLI.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Identify AWS Services for CloudNova",
        type: "knowledge",
        problem:
          "Explore the AWS Management Console and identify services required for CloudNova's infrastructure across computing, storage, networking, security, and container deployment.",
        instruction:
          "Select the mapping that accurately matches AWS services to CloudNova's infrastructure needs.",
        options: [
          "Compute: EC2 & Lambda · Storage: S3 · Containers: ECR & ECS/Fargate · Networking: VPC · Security: IAM · Monitoring: CloudWatch",
          "Compute: S3 · Storage: VPC · Containers: IAM · Monitoring: Route 53",
          "Compute: CloudFront · Storage: CloudWatch · Security: ECR",
          "All infrastructure must run inside a single IAM user without VPC or EC2.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Select Region and Inspect Availability Zones",
        type: "terminal",
        problem:
          "Select an appropriate AWS Region for CloudNova's initial deployment and inspect its available Availability Zones.",
        instruction:
          "List AWS Regions or Availability Zones using `aws ec2 describe-availability-zones`.",
        commands: ["aws ec2 describe-availability-zones"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Understand AWS Edge Locations",
        type: "knowledge",
        problem:
          "Explore AWS Edge Locations and understand their role in delivering content to CloudNova's global users.",
        instruction:
          "Select the statement that accurately describes AWS Edge Locations.",
        options: [
          "Edge Locations are globally distributed endpoints used by services such as Amazon CloudFront to cache and deliver content closer to end users with low latency.",
          "Edge Locations replace VPCs for running private MySQL databases.",
          "Edge Locations are physical developer laptops running Docker Desktop.",
          "Edge Locations store IAM root passwords in plaintext.",
        ],
        correctOption: 0,
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Verify AWS CLI Installation",
        type: "terminal",
        problem:
          "Check whether the AWS CLI is installed and verify its version.",
        instruction: "Run `aws --version` in the terminal.",
        commands: ["aws --version"],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Configure AWS CLI Credentials",
        type: "terminal",
        problem:
          "Configure AWS CLI credentials using an approved IAM identity.",
        instruction: "Run `aws configure` to set region and credentials.",
        commands: ["aws configure"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Verify Current AWS Identity",
        type: "terminal",
        problem:
          "Verify the configured AWS identity using the AWS CLI.",
        instruction: "Run `aws sts get-caller-identity`.",
        commands: ["aws sts get-caller-identity"],
      },
    ],
    completionCriteria: [
      "AWS services relevant to CloudNova's infrastructure are identified.",
      "Regions, Availability Zones, and Edge Locations are understood.",
      "AWS CLI is installed and configured.",
      "The current AWS identity can be verified successfully.",
    ],
  },
  {
    id: "aws-assignment-02",
    number: "02",
    title: "Assignment 02 — Managing Secure Access with AWS IAM",
    shortTitle: "Managing Secure Access with AWS IAM",
    level: "Beginner",
    subtopicNumber: "02",
    subtopicId: "aws-02",
    subtopicTitle: "AWS IAM — Identity and Access Management",
    scenario:
      "CloudNova has onboarded new developers and DevOps engineers. The company needs to provide AWS access without sharing its root account credentials.\n\nDevelopers need access to application resources, while deployment workloads require permissions to interact with services such as ECR, ECS, and CloudWatch.\n\nYou have been assigned to establish secure identity and access management.",
    objective:
      "Configure IAM users, groups, least-privilege policies, workload roles, Docker/ECR/ECS/CloudWatch permissions, and MFA.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Understand IAM Core Concepts",
        type: "knowledge",
        problem:
          "Examine IAM configuration and understand the purpose of users, groups, roles, and policies.",
        instruction:
          "Select the accurate description of IAM Users, Groups, Roles, and Policies.",
        options: [
          "Users represent identities, Groups organize users, Policies are JSON permission documents, and Roles provide temporary credentials assumed by AWS services or workloads.",
          "Groups hold Docker images while Policies store SSH keys.",
          "Root credentials should be shared across every developer in Slack.",
          "Roles permanently disable CloudWatch logging.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create IAM Group and Developer User",
        type: "terminal",
        problem:
          "Create an IAM group named `CloudNova-Developers` and create a development IAM user belonging to that group.",
        instruction:
          "Run `aws iam create-group --group-name CloudNova-Developers`, `aws iam create-user --user-name dev-alex`, and `aws iam add-user-to-group --group-name CloudNova-Developers --user-name dev-alex`.",
        commands: [
          "aws iam create-group --group-name CloudNova-Developers",
          "aws iam create-user --user-name dev-alex",
          "aws iam add-user-to-group --group-name CloudNova-Developers --user-name dev-alex",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Create Least-Privilege IAM Policy",
        type: "editor",
        targetFile: "iam-policy.json",
        problem:
          "Create an IAM policy JSON granting least-privilege permissions (`ecr:GetAuthorizationToken`, `s3:GetObject`) without wildcard `*` admin access.",
        instruction:
          "Write a valid IAM JSON policy in `iam-policy.json` with `Version`, `Statement`, `Effect`, `Action`, and `Resource`.",
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Create an IAM Role for AWS Workloads",
        type: "terminal",
        problem:
          "Create an IAM role that an AWS workload (such as ECS) can assume to access other AWS services.",
        instruction:
          "Run `aws iam create-role --role-name cloudnova-ecs-role --assume-role-policy-document file://trust.json`.",
        commands: [
          "aws iam create-role --role-name cloudnova-ecs-role --assume-role-policy-document file://trust.json",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Identify ECR Permissions for Docker Workloads",
        type: "knowledge",
        problem:
          "Identify the IAM permissions required for Docker workloads to push and pull images from Amazon ECR.",
        instruction:
          "Select the IAM actions required to authenticate, pull, and push ECR images.",
        options: [
          "ecr:GetAuthorizationToken, ecr:BatchCheckLayerAvailability, ecr:GetDownloadUrlForLayer, ecr:BatchGetImage, ecr:PutImage, ecr:InitiateLayerUpload, ecr:UploadLayerPart, ecr:CompleteLayerUpload",
          "s3:DeleteBucket and ec2:TerminateInstances only",
          "iam:DeleteAccountPasswordPolicy",
          "lambda:DeleteFunction",
        ],
        correctOption: 0,
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Identify ECS and CloudWatch Logging Permissions",
        type: "knowledge",
        problem:
          "Identify the permissions required for ECS deployments and CloudWatch logging.",
        instruction:
          "Select the role/permissions set needed for ECS task execution and CloudWatch Logs.",
        options: [
          "ecsTaskExecutionRole permissions including logs:CreateLogStream and logs:PutLogEvents alongside ECR image pull access.",
          "ec2:CreateVpc and route53:DeleteHostedZone only.",
          "No IAM permissions are needed because ECS bypasses IAM.",
          "s3:PutBucketWebsite only.",
        ],
        correctOption: 0,
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Review Permissions and Enable MFA",
        type: "terminal",
        problem:
          "Review configured permissions and enable Multi-Factor Authentication (MFA) for an IAM identity.",
        instruction:
          "Run `aws iam enable-mfa-device --user-name dev-alex --serial-number arn:aws:iam::123456789012:mfa/dev-alex`.",
        commands: [
          "aws iam enable-mfa-device --user-name dev-alex --serial-number arn:aws:iam::123456789012:mfa/dev-alex",
        ],
      },
    ],
    completionCriteria: [
      "IAM users and groups are configured appropriately.",
      "Policies grant only the required permissions.",
      "An IAM role is configured for an AWS workload.",
      "Required Docker-related permissions are identified.",
      "MFA and least-privilege security practices are understood and applied.",
    ],
  },
  {
    id: "aws-assignment-03",
    number: "03",
    title: "Assignment 03 — Running CloudNova's Application on Amazon EC2",
    shortTitle: "Running CloudNova's Application on Amazon EC2",
    level: "Beginner",
    subtopicNumber: "03",
    subtopicId: "aws-03",
    subtopicTitle: "Amazon EC2 for Docker Workloads",
    scenario:
      "CloudNova currently runs its application on a local development server. The company wants to move the application to an AWS virtual machine and run it inside a Docker container.\n\nYou have been assigned to provision an EC2 instance, install Docker, and deploy an Nginx container.",
    objective:
      "Select an EC2 instance type and Ubuntu AMI, launch and connect to the instance via SSH, install and enable Docker, and manage an Nginx container lifecycle.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Select EC2 Instance Type and Ubuntu AMI",
        type: "knowledge",
        problem:
          "Explore available EC2 instance families and identify a suitable instance type and Ubuntu AMI for a basic web application.",
        instruction:
          "Select the appropriate general-purpose instance type and OS for CloudNova's web container.",
        options: [
          "General-purpose `t3.micro` / `t2.micro` with an official Ubuntu LTS AMI.",
          "GPU-accelerated `p4d.24xlarge` with Windows 95.",
          "A static S3 bucket without any compute.",
          "An unconfigured IAM policy file.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Launch an EC2 Instance",
        type: "terminal",
        problem:
          "Launch an EC2 instance using the selected Ubuntu AMI and instance type.",
        instruction:
          "Run `aws ec2 run-instances --image-id ami-ubuntu-2404 --instance-type t3.micro --key-name cloudnova-key`.",
        commands: [
          "aws ec2 run-instances --image-id ami-ubuntu-2404 --instance-type t3.micro --key-name cloudnova-key",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Connect to the Instance Using SSH",
        type: "terminal",
        problem:
          "Configure key pair permissions and connect to the EC2 instance using SSH.",
        instruction:
          "Connect via `ssh -i cloudnova-key.pem ubuntu@54.120.10.25`.",
        commands: ["ssh -i cloudnova-key.pem ubuntu@54.120.10.25"],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Install and Enable Docker on Ubuntu",
        type: "terminal",
        problem:
          "Update the Ubuntu package list, install Docker, and configure Docker to start automatically on boot.",
        instruction:
          "Run `sudo apt update`, `sudo apt install -y docker.io`, and `sudo systemctl enable docker`.",
        commands: [
          "sudo apt update",
          "sudo apt install -y docker.io",
          "sudo systemctl enable docker",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Verify Docker and Pull Nginx",
        type: "terminal",
        problem:
          "Verify the Docker installation and pull the Nginx Docker image.",
        instruction: "Run `docker --version` and `docker pull nginx`.",
        commands: ["docker --version", "docker pull nginx"],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Run and Verify the Nginx Container",
        type: "terminal",
        problem:
          "Run an Nginx container named `cloudnova-web` exposed on port 80 and verify its status and logs.",
        instruction:
          "Run `docker run -d -p 80:80 --name cloudnova-web nginx`, `docker ps`, and `docker logs cloudnova-web`.",
        commands: [
          "docker run -d -p 80:80 --name cloudnova-web nginx",
          "docker ps",
          "docker logs cloudnova-web",
        ],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Manage Container Lifecycle",
        type: "terminal",
        problem:
          "Stop, restart, stop, and remove `cloudnova-web` to practice container lifecycle management.",
        instruction:
          "Run `docker stop cloudnova-web`, `docker start cloudnova-web`, `docker stop cloudnova-web`, and `docker rm cloudnova-web`.",
        commands: [
          "docker stop cloudnova-web",
          "docker start cloudnova-web",
          "docker stop cloudnova-web",
          "docker rm cloudnova-web",
        ],
      },
    ],
    completionCriteria: [
      "An EC2 instance is successfully launched.",
      "SSH connectivity is established.",
      "Docker is installed and running.",
      "An Nginx container is deployed successfully.",
      "The application is accessible through the EC2 public IP when the required network access is configured.",
      "Container management commands work as expected.",
    ],
  },
  {
    id: "aws-assignment-04",
    number: "04",
    title: "Assignment 04 — Designing a Secure AWS Network for CloudNova",
    shortTitle: "Designing a Secure AWS Network for CloudNova",
    level: "Intermediate",
    subtopicNumber: "04",
    subtopicId: "aws-04",
    subtopicTitle: "AWS Networking Fundamentals (VPC, Subnets & Security Groups)",
    scenario:
      "CloudNova's application is growing, and the company wants to separate internet-facing services from internal application resources.\n\nThe company needs a VPC with public and private subnets. It also needs appropriate routing and Security Group rules to control network traffic.\n\nYou have been assigned to design and configure the network infrastructure.",
    objective:
      "Create a VPC, public and private subnets, Internet Gateway, route tables, NAT Gateway routing, and Security Groups, and understand Docker networking on AWS.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Create CloudNova VPC",
        type: "terminal",
        problem:
          "Create a VPC for CloudNova using CIDR block `10.0.0.0/16`.",
        instruction:
          "Run `aws ec2 create-vpc --cidr-block 10.0.0.0/16`.",
        commands: ["aws ec2 create-vpc --cidr-block 10.0.0.0/16"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create Public and Private Subnets",
        type: "terminal",
        problem:
          "Create a public subnet (`10.0.1.0/24`) and a private subnet (`10.0.2.0/24`) inside the VPC.",
        instruction:
          "Run `aws ec2 create-subnet --vpc-id vpc-cloudnova --cidr-block 10.0.1.0/24` and `aws ec2 create-subnet --vpc-id vpc-cloudnova --cidr-block 10.0.2.0/24`.",
        commands: [
          "aws ec2 create-subnet --vpc-id vpc-cloudnova --cidr-block 10.0.1.0/24",
          "aws ec2 create-subnet --vpc-id vpc-cloudnova --cidr-block 10.0.2.0/24",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Create and Attach Internet Gateway",
        type: "terminal",
        problem:
          "Create an Internet Gateway and attach it to CloudNova's VPC.",
        instruction:
          "Run `aws ec2 create-internet-gateway` and `aws ec2 attach-internet-gateway --internet-gateway-id igw-cloudnova --vpc-id vpc-cloudnova`.",
        commands: [
          "aws ec2 create-internet-gateway",
          "aws ec2 attach-internet-gateway --internet-gateway-id igw-cloudnova --vpc-id vpc-cloudnova",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Configure Public Route Table",
        type: "terminal",
        problem:
          "Configure a public route table routing `0.0.0.0/0` to the Internet Gateway and associate it with the public subnet.",
        instruction:
          "Run `aws ec2 create-route --route-table-id rtb-public --destination-cidr-block 0.0.0.0/0 --gateway-id igw-cloudnova` and `aws ec2 associate-route-table --route-table-id rtb-public --subnet-id subnet-public`.",
        commands: [
          "aws ec2 create-route --route-table-id rtb-public --destination-cidr-block 0.0.0.0/0 --gateway-id igw-cloudnova",
          "aws ec2 associate-route-table --route-table-id rtb-public --subnet-id subnet-public",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Configure NAT Gateway for Private Subnet",
        type: "terminal",
        problem:
          "Provide outbound internet access for private subnet resources using a NAT Gateway and private route.",
        instruction:
          "Run `aws ec2 create-nat-gateway --subnet-id subnet-public` and `aws ec2 create-route --route-table-id rtb-private --destination-cidr-block 0.0.0.0/0 --nat-gateway-id nat-cloudnova`.",
        commands: [
          "aws ec2 create-nat-gateway --subnet-id subnet-public",
          "aws ec2 create-route --route-table-id rtb-private --destination-cidr-block 0.0.0.0/0 --nat-gateway-id nat-cloudnova",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Create Security Group and Inbound Rules",
        type: "terminal",
        problem:
          "Create a Security Group allowing only required SSH (22), HTTP (80), and HTTPS (443) traffic.",
        instruction:
          "Run `aws ec2 create-security-group --group-name cloudnova-web-sg --vpc-id vpc-cloudnova` and authorize ports 22, 80, and 443.",
        commands: [
          "aws ec2 create-security-group --group-name cloudnova-web-sg --vpc-id vpc-cloudnova",
          "aws ec2 authorize-security-group-ingress --group-name cloudnova-web-sg --port 22",
          "aws ec2 authorize-security-group-ingress --group-name cloudnova-web-sg --port 80",
          "aws ec2 authorize-security-group-ingress --group-name cloudnova-web-sg --port 443",
        ],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Verify Docker Networking on AWS",
        type: "knowledge",
        problem:
          "Identify how Docker port mapping exposes a container application through the EC2 network interface.",
        instruction:
          "Select the accurate explanation of how Docker port mapping works with EC2 Security Groups.",
        options: [
          "Docker `-p 80:80` binds host port 80 on the EC2 ENI to container port 80; the EC2 Security Group must also allow inbound port 80 while blocking unused ports.",
          "Docker containers bypass VPC Security Groups completely.",
          "Containers require a separate physical Internet Gateway per container.",
          "Private subnets allow inbound internet traffic on all ports by default.",
        ],
        correctOption: 0,
      },
    ],
    completionCriteria: [
      "A VPC is created with a valid CIDR block.",
      "Public and private subnets are configured.",
      "Internet Gateway and routing configuration are applied.",
      "Private subnet outbound connectivity is configured where required.",
      "Security Groups restrict unnecessary inbound traffic.",
      "Docker application traffic is understood in relation to AWS networking.",
    ],
  },
  {
    id: "aws-assignment-05",
    number: "05",
    title: "Assignment 05 — Managing Docker Images with Amazon ECR",
    shortTitle: "Managing Docker Images with Amazon ECR",
    level: "Intermediate",
    subtopicNumber: "05",
    subtopicId: "aws-05",
    subtopicTitle: "Amazon ECR — Container Registry",
    scenario:
      "CloudNova's development team builds Docker images locally, but there is no centralized registry for storing application images.\n\nThe deployment team needs a private image registry where approved Docker images can be stored and accessed during application deployment.\n\nYou have been assigned to configure Amazon ECR and manage the company's Docker images.",
    objective:
      "Create a private ECR repository, authenticate Docker with ECR, build, tag, push, and pull images, and review image scanning and lifecycle policies.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Understand Amazon ECR Features",
        type: "knowledge",
        problem:
          "Explore Amazon ECR and understand its private repository management features.",
        instruction:
          "Select the core capabilities provided by Amazon ECR.",
        options: [
          "Private Docker/OCI image hosting, IAM-integrated access control, automated vulnerability scanning, and lifecycle policies to clean up old images.",
          "Running Linux virtual machines directly inside S3 buckets.",
          "Replacing Git branches for source code editing.",
          "Managing DNS A records for external browsers.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create Private ECR Repository",
        type: "terminal",
        problem:
          "Create a private ECR repository named `cloudnova-app` and retrieve its repository URI.",
        instruction:
          "Run `aws ecr create-repository --repository-name cloudnova-app`.",
        commands: ["aws ecr create-repository --repository-name cloudnova-app"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Authenticate Docker with ECR",
        type: "terminal",
        problem:
          "Authenticate Docker with Amazon ECR using the AWS CLI.",
        instruction:
          "Run `aws ecr get-login-password` and `docker login 123456789012.dkr.ecr.us-east-1.amazonaws.com`.",
        commands: [
          "aws ecr get-login-password",
          "docker login 123456789012.dkr.ecr.us-east-1.amazonaws.com",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Build and Tag Docker Image for ECR",
        type: "terminal",
        problem:
          "Build a Docker image for CloudNova and tag it with the ECR repository URI.",
        instruction:
          "Run `docker build -t cloudnova-app:v1 .` and `docker tag cloudnova-app:v1 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1`.",
        commands: [
          "docker build -t cloudnova-app:v1 .",
          "docker tag cloudnova-app:v1 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Push Image and Verify in ECR",
        type: "terminal",
        problem:
          "Push the tagged image to the private ECR repository and verify it appears.",
        instruction:
          "Run `docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1` and `aws ecr describe-images --repository-name cloudnova-app`.",
        commands: [
          "docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1",
          "aws ecr describe-images --repository-name cloudnova-app",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Pull Image from ECR",
        type: "terminal",
        problem:
          "Pull the image from ECR to verify it can be retrieved successfully.",
        instruction:
          "Run `docker pull 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1`.",
        commands: [
          "docker pull 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1",
        ],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Review ECR Security and Lifecycle Policies",
        type: "knowledge",
        problem:
          "Review repository access permissions, image scanning, and lifecycle policy options.",
        instruction:
          "Select the best practice for securing and maintaining ECR repositories.",
        options: [
          "Restrict push/pull via IAM policies, enable scan-on-push for vulnerabilities, and attach lifecycle policies to expire untagged or older images.",
          "Make all company ECR repositories publicly writable.",
          "Disable vulnerability scanning in production.",
          "Store database passwords inside image tags.",
        ],
        correctOption: 0,
      },
    ],
    completionCriteria: [
      "A private ECR repository is created.",
      "Docker successfully authenticates with ECR.",
      "An application image is tagged and pushed successfully.",
      "The image can be pulled from the repository.",
      "Repository access and image management practices are understood.",
    ],
  },
  {
    id: "aws-assignment-06",
    number: "06",
    title: "Assignment 06 — Deploying CloudNova's Application Using ECS and Fargate",
    shortTitle: "Deploying CloudNova's Application Using ECS and Fargate",
    level: "Intermediate",
    subtopicNumber: "06",
    subtopicId: "aws-06",
    subtopicTitle: "Amazon ECS & AWS Fargate",
    scenario:
      "CloudNova's application is now stored in Amazon ECR. The company wants to deploy it without manually managing Docker containers on individual EC2 instances.\n\nThe DevOps team has decided to use Amazon ECS with AWS Fargate to manage container deployment.\n\nYou have been assigned to configure the ECS environment and deploy the application.",
    objective:
      "Understand ECS clusters, task definitions, tasks, and services, deploy CloudNova on AWS Fargate, verify running tasks, and compare ECS on EC2 vs Fargate.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Understand ECS Components",
        type: "knowledge",
        problem:
          "Explore Amazon ECS and understand clusters, task definitions, tasks, and services.",
        instruction:
          "Select the accurate mapping of ECS core concepts.",
        options: [
          "Cluster: logical grouping of resources · Task Definition: container blueprint · Task: running instantiation · Service: maintains desired task count and networking.",
          "Cluster: Dockerfile · Task Definition: IAM user · Service: S3 bucket.",
          "Fargate requires manual SSH patching of every host OS.",
          "Task Definitions cannot reference ECR images.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create ECS Cluster",
        type: "terminal",
        problem: "Create an ECS cluster named `cloudnova-cluster`.",
        instruction:
          "Run `aws ecs create-cluster --cluster-name cloudnova-cluster`.",
        commands: ["aws ecs create-cluster --cluster-name cloudnova-cluster"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Register ECS Task Definition",
        type: "terminal",
        problem:
          "Create a task definition referencing the ECR image with CPU (`256`) and memory (`512`) requirements.",
        instruction:
          "Run `aws ecs register-task-definition --family cloudnova-task --cpu 256 --memory 512 --image 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1`.",
        commands: [
          "aws ecs register-task-definition --family cloudnova-task --cpu 256 --memory 512 --image 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v1",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Configure Ports, Env, Logs, and Execution Role",
        type: "knowledge",
        problem:
          "Review container port mappings, environment variables, awslogs driver, and `ecsTaskExecutionRole`.",
        instruction:
          "Why does a Fargate Task Definition require `executionRoleArn` (`ecsTaskExecutionRole`)?",
        options: [
          "It allows the ECS agent/Fargate to pull container images from ECR and publish container logs to CloudWatch Logs.",
          "It grants end users root SSH access to AWS data centers.",
          "It configures browser cookies for React.",
          "It creates an S3 static website automatically.",
        ],
        correctOption: 0,
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Deploy ECS Service with AWS Fargate",
        type: "terminal",
        problem:
          "Select AWS Fargate as the launch type and create an ECS service using `cloudnova-task`.",
        instruction:
          "Run `aws ecs create-service --cluster cloudnova-cluster --service-name cloudnova-svc --task-definition cloudnova-task --desired-count 2 --launch-type FARGATE`.",
        commands: [
          "aws ecs create-service --cluster cloudnova-cluster --service-name cloudnova-svc --task-definition cloudnova-task --desired-count 2 --launch-type FARGATE",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Verify Running Fargate Tasks",
        type: "terminal",
        problem:
          "Verify that the desired number of application tasks are running in `cloudnova-cluster`.",
        instruction:
          "Run `aws ecs describe-tasks --cluster cloudnova-cluster`.",
        commands: ["aws ecs describe-tasks --cluster cloudnova-cluster"],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Compare ECS on EC2 vs AWS Fargate",
        type: "knowledge",
        problem:
          "Compare operational responsibilities between running ECS on EC2 and ECS on AWS Fargate.",
        instruction:
          "Select the accurate comparison between ECS on EC2 and ECS on Fargate.",
        options: [
          "With ECS on EC2 you manage and scale the underlying EC2 instances; with AWS Fargate AWS manages the serverless container infrastructure so you only configure tasks and services.",
          "ECS on EC2 cannot use Docker images from ECR.",
          "Fargate requires you to manually install Docker via SSH on every node.",
          "Both require identical OS-level server patching by the customer.",
        ],
        correctOption: 0,
      },
    ],
    completionCriteria: [
      "An ECS cluster is created.",
      "A task definition references the correct ECR image.",
      "IAM, networking, and container configurations are appropriate.",
      "An ECS service is successfully deployed using Fargate.",
      "Running tasks are verified.",
      "The differences between ECS on EC2 and Fargate are understood.",
    ],
  },
  {
    id: "aws-assignment-07",
    number: "07",
    title: "Assignment 07 — Monitoring and Managing CloudNova's Production Application",
    shortTitle: "Monitoring and Managing CloudNova's Production Application",
    level: "Advanced",
    subtopicNumber: "07",
    subtopicId: "aws-07",
    subtopicTitle: "Monitoring and Production Docker on AWS",
    scenario:
      "CloudNova has successfully deployed its application using ECS and Fargate. However, the company needs to monitor application performance, identify failures, and ensure that its production environment remains reliable.\n\nThe DevOps team wants centralized logging, resource monitoring, health checks, and automatic scaling.\n\nYou have been assigned to monitor the production application using AWS monitoring services.",
    objective:
      "Configure CloudWatch logging, inspect logs and CPU/memory metrics, configure health checks and ECS scaling, troubleshoot failures, and complete the end-to-end ECR → ECS → Fargate → CloudWatch workflow.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Configure CloudWatch Logs for ECS",
        type: "terminal",
        problem:
          "Explore Amazon CloudWatch and inspect configured CloudWatch log groups for ECS.",
        instruction: "Run `aws logs describe-log-groups`.",
        commands: ["aws logs describe-log-groups"],
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Inspect Log Streams and Service Metrics",
        type: "terminal",
        problem:
          "Inspect application log events and CPU/memory metrics for the ECS service.",
        instruction:
          "Run `aws logs get-log-events --log-group-name /ecs/cloudnova-task` and `aws cloudwatch get-metric-statistics --namespace AWS/ECS --metric-name CPUUtilization`.",
        commands: [
          "aws logs get-log-events --log-group-name /ecs/cloudnova-task",
          "aws cloudwatch get-metric-statistics --namespace AWS/ECS --metric-name CPUUtilization",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Understand Container Health Checks",
        type: "knowledge",
        problem:
          "Examine how container health checks allow ECS to detect and replace unhealthy tasks.",
        instruction:
          "What happens when an ECS task fails its configured container health check?",
        options: [
          "ECS marks the task as UNHEALTHY, stops it, and launches a replacement healthy task to maintain desired count.",
          "ECS deletes the ECR repository immediately.",
          "CloudWatch stops collecting all metrics permanently.",
          "The VPC CIDR block is deleted.",
        ],
        correctOption: 0,
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Configure ECS Service Auto Scaling",
        type: "terminal",
        problem:
          "Configure ECS service scaling to handle traffic spikes.",
        instruction:
          "Run `aws ecs update-service --cluster cloudnova-cluster --service cloudnova-svc --desired-count 4`.",
        commands: [
          "aws ecs update-service --cluster cloudnova-cluster --service cloudnova-svc --desired-count 4",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Review Production Deployment Best Practices",
        type: "knowledge",
        problem:
          "Review production practices including versioned tags, private ECR, least-privilege IAM, private subnets, and rollback plans.",
        instruction:
          "Which practice reduces risk during production Docker deployments on AWS?",
        options: [
          "Use immutable versioned image tags, private ECR repositories, least-privilege IAM roles, health checks, CloudWatch monitoring, and tested rollback procedures.",
          "Always deploy `:latest` with root credentials and public security groups.",
          "Disable health checks so failing containers never restart.",
          "Expose database ports to `0.0.0.0/0`.",
        ],
        correctOption: 0,
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Troubleshoot Application Failure via Logs",
        type: "terminal",
        problem:
          "Troubleshoot a simulated application failure using CloudWatch logs and ECS task status.",
        instruction:
          "Run `aws ecs describe-tasks --cluster cloudnova-cluster` and `aws logs get-log-events --log-group-name /ecs/cloudnova-task`.",
        commands: [
          "aws ecs describe-tasks --cluster cloudnova-cluster",
          "aws logs get-log-events --log-group-name /ecs/cloudnova-task",
        ],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Complete End-to-End CloudNova Deployment",
        type: "terminal",
        problem:
          "Execute the complete ECR → ECS → Fargate → CloudWatch deployment verification sequence.",
        instruction:
          "Build/push `cloudnova-prod:v2`, update/verify ECS Fargate tasks, and inspect CloudWatch logs.",
        commands: [
          "docker build -t cloudnova-prod:v2 .",
          "docker push 123456789012.dkr.ecr.us-east-1.amazonaws.com/cloudnova-app:v2",
          "aws ecs describe-tasks --cluster cloudnova-cluster",
          "aws logs get-log-events --log-group-name /ecs/cloudnova-task",
        ],
      },
    ],
    completionCriteria: [
      "Application logs are available in CloudWatch.",
      "CPU and memory metrics can be inspected.",
      "Container health checks are configured and understood.",
      "ECS service scaling is understood and configured where required.",
      "Production deployment practices are reviewed.",
      "The complete ECR → ECS → Fargate → CloudWatch workflow is demonstrated.",
    ],
  },
  {
    id: "aws-assignment-08",
    number: "08",
    title: "Assignment 08 — Managing CloudNova's Application Files with Amazon S3",
    shortTitle: "Managing CloudNova's Application Files with Amazon S3",
    level: "Intermediate",
    subtopicNumber: "08",
    subtopicId: "aws-08",
    subtopicTitle: "Amazon S3 – Simple Storage Service",
    scenario:
      "CloudNova is introducing features that allow customers to upload profile pictures, documents, and other files.\n\nStoring all these files directly on application servers would make storage management and scaling difficult. The company has decided to use Amazon S3 for scalable object storage.\n\nYou have been assigned to create and manage the company's S3 storage infrastructure.",
    objective:
      "Understand S3 buckets and objects, create a bucket, organize prefixes, upload/download/list objects via AWS CLI, apply bucket policies and versioning, and understand storage classes, lifecycle rules, and static website hosting.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Understand S3 Buckets, Objects, Keys, and Metadata",
        type: "knowledge",
        problem:
          "Explore Amazon S3 and understand how buckets, objects, keys, and metadata are organized.",
        instruction:
          "Select the accurate description of Amazon S3 object structure.",
        options: [
          "Buckets are globally uniquely named regional containers; each Object contains its file Data, a unique Key (path/name), and Metadata such as content type and size.",
          "Buckets only exist inside EC2 EBS volumes.",
          "Object keys must be identical across every file in a bucket.",
          "S3 cannot store images or PDFs.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create an S3 Bucket",
        type: "terminal",
        problem:
          "Create an S3 bucket named `cloudnova-app-storage`.",
        instruction: "Run `aws s3 mb s3://cloudnova-app-storage`.",
        commands: ["aws s3 mb s3://cloudnova-app-storage"],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Organize Files Using Logical Prefixes",
        type: "terminal",
        problem:
          "Upload sample files under `images/`, `documents/`, and `backups/` prefixes.",
        instruction:
          "Upload files to `s3://cloudnova-app-storage/images/logo.png`, `documents/terms.pdf`, and `backups/db.sql`.",
        commands: [
          "aws s3 cp logo.png s3://cloudnova-app-storage/images/logo.png",
          "aws s3 cp terms.pdf s3://cloudnova-app-storage/documents/terms.pdf",
          "aws s3 cp db.sql s3://cloudnova-app-storage/backups/db.sql",
        ],
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Upload, Download, and List Objects",
        type: "terminal",
        problem:
          "Upload `profile.jpg`, download it locally, and list stored objects in `cloudnova-app-storage`.",
        instruction:
          "Run `aws s3 cp profile.jpg s3://cloudnova-app-storage/images/profile.jpg`, `aws s3 cp s3://cloudnova-app-storage/images/profile.jpg ./profile.jpg`, and `aws s3 ls s3://cloudnova-app-storage/`.",
        commands: [
          "aws s3 cp profile.jpg s3://cloudnova-app-storage/images/profile.jpg",
          "aws s3 cp s3://cloudnova-app-storage/images/profile.jpg ./profile.jpg",
          "aws s3 ls s3://cloudnova-app-storage/",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Select Appropriate S3 Storage Classes",
        type: "knowledge",
        problem:
          "Examine S3 storage classes for frequently accessed vs archival data.",
        instruction:
          "Which storage classes best fit active profile images vs long-term compliance backups?",
        options: [
          "S3 Standard for frequently accessed active images, and S3 Glacier Flexible Retrieval / Glacier Deep Archive for long-term archival backups.",
          "S3 Glacier Deep Archive for real-time active images and S3 Standard for 10-year cold backups.",
          "S3 One Zone-IA for critical unbacked-up primary databases.",
          "All S3 objects have identical retrieval latency and cost.",
        ],
        correctOption: 0,
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Configure Bucket Policy and Enable Versioning",
        type: "editor",
        targetFile: "s3-bucket-policy.json",
        problem:
          "Write a least-privilege S3 bucket policy granting `s3:GetObject` on `arn:aws:s3:::cloudnova-app-storage/*` and verify Block Public Access principles.",
        instruction:
          "Write the JSON bucket policy in `s3-bucket-policy.json` with `Version`, `Statement`, `Effect`, `Action` (`s3:GetObject`), and `Resource`.",
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Enable Versioning, Lifecycle Transition, and Static Hosting",
        type: "terminal",
        problem:
          "Enable bucket versioning, configure a lifecycle transition rule, and configure static website hosting.",
        instruction:
          "Run `aws s3api put-bucket-versioning --bucket cloudnova-app-storage --versioning-configuration Status=Enabled`, `aws s3api put-bucket-lifecycle-configuration --bucket cloudnova-app-storage`, and `aws s3 website s3://cloudnova-app-storage --index-document index.html`.",
        commands: [
          "aws s3api put-bucket-versioning --bucket cloudnova-app-storage --versioning-configuration Status=Enabled",
          "aws s3api put-bucket-lifecycle-configuration --bucket cloudnova-app-storage",
          "aws s3 website s3://cloudnova-app-storage --index-document index.html",
        ],
      },
    ],
    completionCriteria: [
      "An S3 bucket is created.",
      "Objects can be uploaded, downloaded, and listed.",
      "Files are organized using appropriate object keys.",
      "Storage class options are understood.",
      "Access controls are configured securely.",
      "Versioning and lifecycle management are configured or demonstrated.",
      "Static website hosting and CloudFront integration are understood.",
    ],
  },
  {
    id: "aws-assignment-09",
    number: "09",
    title: "Assignment 09 — Automating CloudNova's Workflows with AWS Lambda",
    shortTitle: "Automating CloudNova's Workflows with AWS Lambda",
    level: "Intermediate",
    subtopicNumber: "09",
    subtopicId: "aws-09",
    subtopicTitle: "AWS Lambda Functions",
    scenario:
      "CloudNova wants to automate repetitive application operations. For example, whenever a customer uploads an image, the company wants to trigger an automatic processing function without maintaining a continuously running server.\n\nThe company has decided to use AWS Lambda for event-driven automation.\n\nYou have been assigned to create Lambda functions and integrate them with AWS services.",
    objective:
      "Understand serverless computing, create and test a Python Lambda function (`cloudnova-image-processor`), configure IAM execution roles, S3 event triggers, environment variables, CloudWatch monitoring, and compare EC2 vs Lambda.",
    tasks: [
      {
        id: "task-1",
        order: 1,
        title: "Task 1 — Understand Serverless Computing",
        type: "knowledge",
        problem:
          "Explore AWS Lambda and understand serverless computing and how it differs from traditional server-based infrastructure.",
        instruction:
          "Select the accurate description of AWS Lambda serverless execution.",
        options: [
          "AWS manages the underlying servers, scaling, and runtime; your code executes in response to events and you pay based on requests and execution duration.",
          "Serverless means no physical servers exist anywhere in AWS.",
          "Lambda functions must run 24/7 even when zero events occur.",
          "Lambda only supports manually clicking buttons in the browser.",
        ],
        correctOption: 0,
      },
      {
        id: "task-2",
        order: 2,
        title: "Task 2 — Create Python Lambda Function",
        type: "terminal",
        problem:
          "Create a Lambda function named `cloudnova-image-processor` using the Python runtime.",
        instruction:
          "Run `aws lambda create-function --function-name cloudnova-image-processor --runtime python3.12 --handler lambda_function.lambda_handler --role arn:aws:iam::123456789012:role/lambda-s3-role`.",
        commands: [
          "aws lambda create-function --function-name cloudnova-image-processor --runtime python3.12 --handler lambda_function.lambda_handler --role arn:aws:iam::123456789012:role/lambda-s3-role",
        ],
      },
      {
        id: "task-3",
        order: 3,
        title: "Task 3 — Write Python Lambda Handler",
        type: "editor",
        targetFile: "lambda_function.py",
        problem:
          "Write a Python Lambda handler (`lambda_handler(event, context)`) that reads `os.environ.get(\"BUCKET_NAME\")`, logs via `logging`, and returns HTTP `200`.",
        instruction:
          "Write `lambda_function.py` defining `lambda_handler(event, context)` with `logging` and `os.environ.get`.",
      },
      {
        id: "task-4",
        order: 4,
        title: "Task 4 — Test Lambda Function and Explore Event Sources",
        type: "terminal",
        problem:
          "Invoke `cloudnova-image-processor` with a test event payload.",
        instruction:
          "Run `aws lambda invoke --function-name cloudnova-image-processor out.json`.",
        commands: [
          "aws lambda invoke --function-name cloudnova-image-processor out.json",
        ],
      },
      {
        id: "task-5",
        order: 5,
        title: "Task 5 — Configure S3 Event Trigger and Least-Privilege Permissions",
        type: "terminal",
        problem:
          "Grant Amazon S3 permission to invoke `cloudnova-image-processor` on object upload.",
        instruction:
          "Run `aws lambda add-permission --function-name cloudnova-image-processor --principal s3.amazonaws.com --action lambda:InvokeFunction`.",
        commands: [
          "aws lambda add-permission --function-name cloudnova-image-processor --principal s3.amazonaws.com --action lambda:InvokeFunction",
        ],
      },
      {
        id: "task-6",
        order: 6,
        title: "Task 6 — Configure Environment Variables and Inspect Logs",
        type: "terminal",
        problem:
          "Configure `ENVIRONMENT=production` and `BUCKET_NAME=cloudnova-app-storage` on the Lambda function and check CloudWatch Logs.",
        instruction:
          "Run `aws lambda update-function-configuration --function-name cloudnova-image-processor --environment Variables={ENVIRONMENT=production,BUCKET_NAME=cloudnova-app-storage}` and `aws logs get-log-events --log-group-name /aws/lambda/cloudnova-image-processor`.",
        commands: [
          "aws lambda update-function-configuration --function-name cloudnova-image-processor --environment Variables={ENVIRONMENT=production,BUCKET_NAME=cloudnova-app-storage}",
          "aws logs get-log-events --log-group-name /aws/lambda/cloudnova-image-processor",
        ],
      },
      {
        id: "task-7",
        order: 7,
        title: "Task 7 — Compare Lambda Scaling, Limits, and EC2",
        type: "knowledge",
        problem:
          "Review CloudWatch metrics (invocations, duration, errors, throttling), Lambda limits, and EC2 vs Lambda.",
        instruction:
          "When should CloudNova choose Amazon EC2 vs AWS Lambda?",
        options: [
          "Choose EC2 for continuously running stateful/custom workloads where you manage instances; choose Lambda for short-lived event-driven tasks with automatic scaling.",
          "Choose Lambda for multi-day blocking CPU jobs and EC2 for 50ms S3 triggers.",
          "Lambda has no timeout, memory, or concurrency limits.",
          "EC2 bills only per invocation and never charges for idle hours.",
        ],
        correctOption: 0,
      },
    ],
    completionCriteria: [
      "A Python Lambda function is created and deployed.",
      "The function executes successfully when tested.",
      "An appropriate execution role is configured.",
      "An event trigger is understood and demonstrated.",
      "Environment variables are configured and accessed.",
      "Execution logs and metrics are available in CloudWatch.",
      "Lambda scaling and limitations are understood.",
      "The differences between EC2 and Lambda are clearly understood.",
    ],
  },
];

function getAwsAssignmentById(assignmentId) {
  return AWS_ASSIGNMENTS.find((a) => a.id === assignmentId) || null;
}

function sanitizeAwsAssignmentForLearner(assignment) {
  if (!assignment) return null;
  return {
    ...assignment,
    tasks: assignment.tasks.map((t) => {
      const { commands, correctOption, ...safeTask } = t;
      return safeTask;
    }),
  };
}

function createInitialAwsEnvState(assignmentId) {
  return {
    assignmentId,
    cwd: "cloudnova",
    configured: false,
    iamGroups: [],
    iamUsers: [],
    iamRoles: [],
    mfaEnabled: [],
    ec2Instances: [],
    vpcs: [],
    subnets: [],
    igws: [],
    natGateways: [],
    securityGroups: [],
    ecrRepos: [],
    ecsClusters: ["cloudnova-cluster"],
    ecsTasks: [],
    ecsServices: [],
    buckets: [],
    s3Objects: [],
    lambdas: [],
    files: {},
    flags: {},
  };
}

module.exports = {
  AWS_ASSIGNMENTS,
  getAwsAssignmentById,
  sanitizeAwsAssignmentForLearner,
  createInitialAwsEnvState,
};
