/**
 * DevOps Learning Platform — AWS Essentials for Docker Curriculum
 * Single Source of Truth based on provided final curriculum.
 * Exact content, objectives, commands, and code examples preserved.
 */

export const awsCurriculum = [
  // ============================================================
  // LESSON 1: AWS Fundamentals
  // ============================================================
  {
    id: "aws-01",
    order: 1,
    number: "01",
    title: "01. AWS Fundamentals",
    shortTitle: "AWS Fundamentals",
    summary:
      "Understand cloud computing and its importance in DevOps, learn AWS infrastructure and service categories, understand Regions and Availability Zones, and explore the AWS Management Console and CLI.",
    estimatedMinutes: 20,
    objectives: [
      "Understand cloud computing and its importance in DevOps.",
      "Learn AWS infrastructure and service categories.",
      "Understand Regions and Availability Zones.",
      "Explore the AWS Management Console and CLI.",
      "Understand how AWS supports Docker deployments.",
    ],
    sections: [
      {
        number: 1,
        title: "1. What is Cloud Computing?",
        animationId: "01.1",
        paragraphs: [
          "Cloud computing provides computing resources such as servers, storage, databases, and networking over the internet.",
          "Instead of purchasing and maintaining physical servers, organizations can use cloud providers to access infrastructure on demand.",
          "For example, an application can run on AWS virtual machines without requiring an organization to maintain its own data center.",
        ],
      },
      {
        number: 2,
        title: "2. Introduction to Amazon Web Services (AWS)",
        animationId: "01.2",
        paragraphs: [
          "AWS is a cloud platform that provides services for computing, storage, networking, databases, security, and application deployment.",
          "Important AWS services for Docker include:",
        ],
        listItems: [
          "EC2 — Run Docker containers on virtual machines.",
          "ECR — Store Docker images.",
          "ECS — Deploy and manage containers.",
          "Fargate — Run containers without managing servers.",
          "VPC — Provide network infrastructure.",
          "IAM — Manage permissions.",
          "CloudWatch — Monitor applications and containers.",
        ],
      },
      {
        number: 3,
        title: "3. Regions, Availability Zones and Global Infrastructure",
        animationId: "01.3",
        paragraphs: [
          "An AWS Region is a geographical area where AWS operates its infrastructure.",
          "An Availability Zone is an isolated location within a Region.",
          "Deploying applications across multiple Availability Zones can improve availability and reduce the impact of infrastructure failures.",
          "AWS operates infrastructure across multiple geographical locations. Important components include:",
        ],
        listItems: [
          "Regions: Geographical areas containing AWS infrastructure.",
          "Availability Zones: Isolated infrastructure locations within Regions.",
          "Edge Locations: Locations used by services such as CloudFront to deliver content closer to users.",
        ],
      },
      {
        number: 4,
        title: "4. AWS Management Console and CLI",
        animationId: "01.4",
        paragraphs: [
          "The AWS Management Console provides a web interface for managing cloud resources.",
          "The AWS CLI allows users to manage AWS services through terminal commands.",
          "Check the AWS CLI installation:",
        ],
        codeSnippet: {
          code: "aws --version",
          language: "bash",
        },
        middleParagraphs: ["Configure AWS credentials:"],
        secondSnippet: {
          code: "aws configure",
          language: "bash",
        },
        afterThirdParagraphs: ["Verify the current AWS identity:"],
        thirdSnippet: {
          code: "aws sts get-caller-identity",
          language: "bash",
        },
      },
    ],
  },

  // ============================================================
  // LESSON 2: AWS IAM — Identity and Access Management
  // ============================================================
  {
    id: "aws-02",
    order: 2,
    number: "02",
    title: "02. AWS IAM — Identity and Access Management",
    shortTitle: "AWS IAM",
    summary:
      "Understand AWS IAM, learn users, groups, roles, and policies, apply least privilege permissions, and configure secure access for Docker workloads.",
    estimatedMinutes: 25,
    objectives: [
      "Understand AWS IAM and its importance.",
      "Learn IAM users, groups, roles, and policies.",
      "Understand permissions and least privilege.",
      "Configure secure access for Docker workloads.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Introduction to IAM",
        animationId: "02.1",
        paragraphs: [
          "AWS Identity and Access Management (IAM) controls who can access AWS resources and what actions they can perform.",
          "IAM helps organizations securely manage access without sharing root account credentials.",
        ],
      },
      {
        number: 2,
        title: "2. Understand IAM Users and Groups",
        animationId: "02.2",
        paragraphs: [
          "IAM User: Represents an identity that can access AWS.",
          "IAM Group: Organizes multiple IAM users with shared permissions.",
          "For example, developers can belong to a Developers group with permissions to access development resources.",
        ],
      },
      {
        number: 3,
        title: "3. Understand IAM Roles",
        animationId: "02.3",
        paragraphs: [
          "An IAM Role provides temporary permissions that can be assumed by trusted users or AWS services.",
          "For example, an EC2 instance can use an IAM Role to access an S3 bucket or ECR without storing long-term access keys inside the application.",
        ],
      },
      {
        number: 4,
        title: "4. Understand IAM Policies",
        animationId: "02.4",
        paragraphs: [
          "IAM policies are JSON documents that define permissions.",
          "Example policy allowing read access to an S3 bucket:",
        ],
        codeSnippet: {
          code: JSON.stringify(
            {
              Version: "2012-10-17",
              Statement: [
                {
                  Effect: "Allow",
                  Action: ["s3:GetObject"],
                  Resource: "arn:aws:s3:::example-bucket/*",
                },
              ],
            },
            null,
            2
          ),
          language: "json",
        },
        postSnippetParagraphs: [
          "Policies can allow or deny specific actions on AWS resources.",
        ],
      },
      {
        number: 5,
        title: "5. Understand IAM Permissions for Docker",
        animationId: "02.5",
        paragraphs: [
          "Docker workflows require permissions to interact with AWS services.",
          "For example:",
        ],
        listItems: [
          "ECR permissions to push and pull images.",
          "ECS permissions to manage container services.",
          "CloudWatch permissions to publish and access logs.",
        ],
        closingParagraphs: [
          "Grant only the permissions required by each workload.",
        ],
      },
      {
        number: 6,
        title: "6. AWS Security Best Practices",
        animationId: "02.6",
        paragraphs: [
          "Important security practices include:",
        ],
        listItems: [
          "Avoid using root account credentials for everyday tasks.",
          "Enable multi-factor authentication.",
          "Use IAM Roles instead of hardcoded access keys where possible.",
          "Apply the principle of least privilege.",
          "Store sensitive credentials securely.",
          "Review access permissions regularly.",
        ],
      },
    ],
  },

  // ============================================================
  // LESSON 3: Amazon EC2 — Running Docker on AWS
  // ============================================================
  {
    id: "aws-03",
    order: 3,
    number: "03",
    title: "03. Amazon EC2 — Running Docker on AWS",
    shortTitle: "Amazon EC2 & Docker",
    summary:
      "Understand EC2 virtual machines, learn instance families and AMIs, launch and connect via SSH, install Docker, and run and manage containers.",
    estimatedMinutes: 30,
    objectives: [
      "Understand EC2 and virtual machines.",
      "Learn instance types and Amazon Machine Images.",
      "Launch and connect to EC2 instances.",
      "Install and configure Docker on EC2.",
      "Run and manage Docker containers in AWS.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Introduction to Amazon EC2",
        animationId: "03.1",
        paragraphs: [
          "Amazon Elastic Compute Cloud (EC2) provides virtual servers in the AWS cloud.",
          "EC2 instances can run applications, websites, databases, and Docker containers.",
          "Users can select the operating system, instance type, storage, and networking configuration.",
        ],
      },
      {
        number: 2,
        title: "2. Understand EC2 Instance Types",
        animationId: "03.2",
        paragraphs: [
          "EC2 provides different instance families for different workloads:",
        ],
        listItems: [
          "General Purpose: Balanced CPU and memory.",
          "Compute Optimized: Suitable for CPU-intensive applications.",
          "Memory Optimized: Suitable for memory-intensive workloads.",
          "Storage Optimized: Designed for high storage performance.",
          "Accelerated Computing: Uses hardware accelerators such as GPUs.",
        ],
      },
      {
        number: 3,
        title: "3. Understand Amazon Machine Images (AMIs)",
        animationId: "03.3",
        paragraphs: [
          "An AMI is a template used to launch EC2 instances.",
          "It contains information such as the operating system and software configuration required to create an instance.",
          "For example, an Ubuntu AMI can be used to launch an Ubuntu Linux server.",
        ],
      },
      {
        number: 4,
        title: "4. Launch an EC2 Instance",
        animationId: "03.4",
        paragraphs: [
          "To launch an instance through the AWS Console:",
        ],
        listItems: [
          "1. Open the EC2 service.",
          "2. Select Launch Instance.",
          "3. Choose an AMI.",
          "4. Select an instance type.",
          "5. Configure a key pair.",
          "6. Configure networking and security groups.",
          "7. Configure storage.",
          "8. Launch the instance.",
        ],
      },
      {
        number: 5,
        title: "5. Connect to an EC2 Instance Using SSH",
        animationId: "03.5",
        paragraphs: [
          "For a Linux instance, SSH can be used to connect.",
          "Set the private key permissions:",
        ],
        codeSnippet: {
          code: "chmod 400 my-key.pem",
          language: "bash",
        },
        middleParagraphs: ["Connect to the instance:"],
        secondSnippet: {
          code: "ssh -i my-key.pem ubuntu@EC2_PUBLIC_IP",
          language: "bash",
        },
        closingParagraphs: ["The username depends on the AMI being used."],
      },
      {
        number: 6,
        title: "6. Install Docker on EC2",
        animationId: "03.6",
        paragraphs: [
          "After connecting to an Ubuntu EC2 instance, update the package list:",
        ],
        codeSnippet: {
          code: "sudo apt update",
          language: "bash",
        },
        middleParagraphs: ["Install Docker:"],
        secondSnippet: {
          code: "sudo apt install docker.io -y",
          language: "bash",
        },
        afterThirdParagraphs: ["Start Docker and enable the service on boot:"],
        thirdSnippet: {
          code: "sudo systemctl start docker\nsudo systemctl enable docker",
          language: "bash",
        },
        closingParagraphs: ["Verify the installation:"],
        fourthSnippet: {
          code: "docker --version",
          language: "bash",
        },
      },
      {
        number: 7,
        title: "7. Run Docker Containers on EC2",
        animationId: "03.7",
        paragraphs: [
          "Download the Nginx image:",
        ],
        codeSnippet: {
          code: "sudo docker pull nginx",
          language: "bash",
        },
        middleParagraphs: ["Run a container:"],
        secondSnippet: {
          code: "sudo docker run -d \\\n  --name web-server \\\n  -p 80:80 \\\n  nginx",
          language: "bash",
        },
        afterThirdParagraphs: ["Check running containers:"],
        thirdSnippet: {
          code: "sudo docker ps",
          language: "bash",
        },
        closingParagraphs: [
          "Access the application using the EC2 public IP address, provided the Security Group allows inbound HTTP traffic.",
        ],
      },
      {
        number: 8,
        title: "8. Manage Docker Containers on EC2",
        animationId: "03.8",
        paragraphs: [
          "View container logs:",
        ],
        codeSnippet: {
          code: "sudo docker logs web-server",
          language: "bash",
        },
        middleParagraphs: ["Stop a container:"],
        secondSnippet: {
          code: "sudo docker stop web-server",
          language: "bash",
        },
        afterThirdParagraphs: ["Restart a container:"],
        thirdSnippet: {
          code: "sudo docker start web-server",
          language: "bash",
        },
        closingParagraphs: ["Remove a container:"],
        fourthSnippet: {
          code: "sudo docker rm -f web-server",
          language: "bash",
        },
      },
    ],
  },

  // ============================================================
  // LESSON 4: AWS Networking — VPC, Subnets and Security Groups
  // ============================================================
  {
    id: "aws-04",
    order: 4,
    number: "04",
    title: "04. AWS Networking — VPC, Subnets and Security Groups",
    shortTitle: "AWS Networking",
    summary:
      "Understand VPCs, CIDR blocks, public and private subnets, Internet Gateways, NAT Gateways, Route Tables, and Security Groups for container communication.",
    estimatedMinutes: 25,
    objectives: [
      "Understand AWS networking.",
      "Learn VPCs, CIDR blocks, and subnets.",
      "Understand public and private networking.",
      "Configure Security Groups.",
      "Understand how Docker applications communicate in AWS.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Introduction to Amazon VPC",
        animationId: "04.1",
        paragraphs: [
          "Amazon Virtual Private Cloud (VPC) allows users to create an isolated virtual network inside AWS.",
          "A VPC defines the network environment in which resources such as EC2 instances and container workloads operate.",
        ],
      },
      {
        number: 2,
        title: "2. Understand VPC and CIDR Blocks",
        animationId: "04.2",
        paragraphs: [
          "A VPC uses a CIDR block to define its IP address range. Example:",
        ],
        codeSnippet: {
          code: "10.0.0.0/16",
          language: "text",
        },
        postSnippetParagraphs: [
          "CIDR notation defines the network range and available IP addresses.",
          "Planning CIDR ranges properly helps prevent address conflicts when connecting multiple networks.",
        ],
      },
      {
        number: 3,
        title: "3. Understand Public and Private Subnets",
        animationId: "04.3",
        paragraphs: [
          "A subnet divides a VPC into smaller network segments.",
          "Public Subnet: Has a route to an Internet Gateway.",
          "Private Subnet: Does not have a direct route to an Internet Gateway.",
          "For example, an internet-facing application can use a public subnet, while internal application services can run in private subnets.",
        ],
      },
      {
        number: 4,
        title: "4. Understand Internet Gateways and NAT Gateways",
        animationId: "04.4",
        paragraphs: [
          "An Internet Gateway allows resources in a public subnet to communicate with the internet when the appropriate routes and public addressing are configured.",
          "A NAT Gateway allows resources in a private subnet to initiate outbound internet connections without accepting unsolicited inbound connections from the internet.",
        ],
      },
      {
        number: 5,
        title: "5. Understand Route Tables",
        animationId: "04.5",
        paragraphs: [
          "Route tables define where network traffic is directed. Example:",
        ],
        codeSnippet: {
          code: "Destination       Target\n10.0.0.0/16       local\n0.0.0.0/0         Internet Gateway",
          language: "text",
        },
        postSnippetParagraphs: [
          "The default route sends internet-bound traffic through the Internet Gateway in a public subnet.",
          "Private subnet route tables can use a NAT Gateway for outbound internet access.",
        ],
      },
      {
        number: 6,
        title: "6. Understand Security Groups",
        animationId: "04.6",
        paragraphs: [
          "Security Groups act as virtual firewalls for AWS resources.",
          "They control inbound and outbound traffic.",
          "Common application rules include:",
        ],
        listItems: [
          "SSH — TCP port 22.",
          "HTTP — TCP port 80.",
          "HTTPS — TCP port 443.",
        ],
        closingParagraphs: [
          "Only open the ports required by the application. Restrict SSH access to trusted IP addresses.",
        ],
      },
      {
        number: 7,
        title: "7. Understand Docker Container Networking on AWS",
        animationId: "04.7",
        paragraphs: [
          "Docker containers use their own networking configuration to communicate with other containers and external systems.",
          "When running Docker on EC2, application traffic passes through the EC2 network interface and its Security Group rules.",
          "For example, a container running on port 80 can be exposed through EC2 port 80 using port mapping:",
        ],
        codeSnippet: {
          code: "docker run -d -p 80:80 nginx",
          language: "bash",
        },
        postSnippetParagraphs: [
          "Understanding both Docker networking and AWS VPC networking is important for exposing applications securely.",
        ],
      },
    ],
  },

  // ============================================================
  // LESSON 5: Amazon ECR — Elastic Container Registry
  // ============================================================
  {
    id: "aws-05",
    order: 5,
    number: "05",
    title: "05. Amazon ECR — Elastic Container Registry",
    shortTitle: "Amazon ECR",
    summary:
      "Understand Amazon ECR, create repositories, authenticate Docker with ECR, tag, push, pull container images, and implement registry security.",
    estimatedMinutes: 25,
    objectives: [
      "Understand Amazon ECR.",
      "Create private Docker image repositories.",
      "Authenticate Docker with ECR.",
      "Push and pull Docker images.",
      "Understand image tagging and registry security.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Introduction to Amazon ECR",
        animationId: "05.1",
        paragraphs: [
          "Amazon Elastic Container Registry (ECR) is a managed container image registry.",
          "It stores Docker images so they can be accessed by EC2 instances, ECS services, and other container environments.",
        ],
      },
      {
        number: 2,
        title: "2. ECR Repositories: Create and List",
        animationId: "05.2",
        paragraphs: [
          "An ECR repository stores container images. For example, a company can create separate repositories for its frontend and backend applications.",
          "Repositories can be managed using the AWS Console or AWS CLI.",
          "Create a repository:",
        ],
        codeSnippet: {
          code: "aws ecr create-repository \\\n  --repository-name devops-app \\\n  --region ap-south-1",
          language: "bash",
        },
        middleParagraphs: ["List repositories:"],
        secondSnippet: {
          code: "aws ecr describe-repositories \\\n  --region ap-south-1",
          language: "bash",
        },
      },
      {
        number: 3,
        title: "3. Authenticate Docker with ECR",
        animationId: "05.3",
        paragraphs: [
          "Authenticate Docker using the AWS CLI:",
        ],
        codeSnippet: {
          code: "aws ecr get-login-password --region ap-south-1 | \\\ndocker login --username AWS \\\n--password-stdin ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com",
          language: "bash",
        },
        postSnippetParagraphs: [
          "Replace ACCOUNT_ID with your AWS account ID.",
        ],
      },
      {
        number: 4,
        title: "4. Tag Docker Images for ECR",
        animationId: "05.4",
        paragraphs: [
          "Build a local image:",
        ],
        codeSnippet: {
          code: "docker build -t devops-app:v1 .",
          language: "bash",
        },
        middleParagraphs: ["Tag the image for ECR:"],
        secondSnippet: {
          code: "docker tag devops-app:v1 \\\nACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/devops-app:v1",
          language: "bash",
        },
        closingParagraphs: [
          "The repository URI identifies where the image will be stored.",
        ],
      },
      {
        number: 5,
        title: "5. Push Docker Images to ECR",
        animationId: "05.5",
        paragraphs: [
          "Push the image:",
        ],
        codeSnippet: {
          code: "docker push \\\nACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/devops-app:v1",
          language: "bash",
        },
        postSnippetParagraphs: [
          "After pushing, the image appears in the ECR repository.",
        ],
      },
      {
        number: 6,
        title: "6. Pull Docker Images from ECR",
        animationId: "05.6",
        paragraphs: [
          "Authenticate Docker with ECR and pull the image:",
        ],
        codeSnippet: {
          code: "docker pull \\\nACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/devops-app:v1",
          language: "bash",
        },
        postSnippetParagraphs: [
          "The downloaded image can then be used to start a container.",
        ],
      },
      {
        number: 7,
        title: "7. Understand ECR Security and Image Management",
        animationId: "05.7",
        paragraphs: [
          "Important practices include:",
        ],
        listItems: [
          "Keep repositories private unless public access is required.",
          "Use IAM policies to control repository access.",
          "Avoid embedding credentials in Docker images.",
          "Use meaningful image tags.",
          "Enable image scanning where appropriate.",
          "Configure lifecycle policies to remove outdated images.",
        ],
      },
    ],
  },

  // ============================================================
  // LESSON 6: Amazon ECS and AWS Fargate
  // ============================================================
  {
    id: "aws-06",
    order: 6,
    number: "06",
    title: "06. Amazon ECS and AWS Fargate",
    shortTitle: "Amazon ECS & Fargate",
    summary:
      "Understand container orchestration, explore Amazon ECS architecture, task definitions, services, clusters, and deploy serverless containers with AWS Fargate.",
    estimatedMinutes: 30,
    objectives: [
      "Understand container orchestration.",
      "Learn Amazon ECS architecture.",
      "Understand clusters, tasks, and services.",
      "Deploy Docker containers using ECS.",
      "Understand AWS Fargate.",
      "Compare ECS on EC2 with Fargate.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Container Orchestration and Amazon ECS",
        animationId: "06.1",
        paragraphs: [
          "Running a few Docker containers manually is manageable. However, production environments may require many containers across multiple machines.",
          "Container orchestration automates container deployment, scheduling, scaling, networking, and recovery.",
          "Amazon Elastic Container Service (ECS) is AWS's container orchestration service.",
          "It helps deploy, manage, and scale Docker containers without requiring users to manually manage every container.",
        ],
      },
      {
        number: 2,
        title: "2. Understand ECS Architecture",
        animationId: "06.2",
        paragraphs: [
          "Important ECS components include:",
        ],
        listItems: [
          "Cluster: Logical grouping of resources used to run tasks and services.",
          "Task Definition: Blueprint describing how containers should run.",
          "Task: A running instance of a task definition.",
          "Service: Maintains the desired number of running tasks.",
          "Container: The application process running from an image.",
        ],
      },
      {
        number: 3,
        title: "3. Understand ECS Task Definitions",
        animationId: "06.3",
        paragraphs: [
          "A task definition describes the container configuration. It includes:",
        ],
        listItems: [
          "Container image.",
          "CPU and memory requirements.",
          "Port mappings.",
          "Environment variables.",
          "Logging configuration.",
          "IAM roles.",
        ],
        closingParagraphs: [
          "ECS uses task definitions to create and run containers.",
        ],
      },
      {
        number: 4,
        title: "4. Understand AWS Fargate",
        animationId: "06.4",
        paragraphs: [
          "AWS Fargate is a serverless compute engine for containers.",
          "It allows users to run ECS tasks without provisioning or managing EC2 container hosts.",
          "AWS manages the underlying infrastructure while users configure the container resources and deployment settings.",
        ],
      },
      {
        number: 5,
        title: "5. Deploy a Docker Application Using ECS",
        animationId: "06.5",
        paragraphs: [
          "A typical deployment workflow is:",
        ],
        listItems: [
          "1. Build a Docker image.",
          "2. Push the image to Amazon ECR.",
          "3. Create an ECS cluster.",
          "4. Create a task definition referencing the ECR image.",
          "5. Configure networking and IAM roles.",
          "6. Create an ECS service.",
          "7. Verify that the application is running.",
        ],
      },
      {
        number: 6,
        title: "6. ECS on EC2 vs Fargate",
        animationId: "06.6",
        paragraphs: [
          "ECS on EC2: Users manage the EC2 instances that host containers.",
          "ECS on Fargate: AWS manages the underlying compute infrastructure.",
          "EC2 provides more control over the host environment, while Fargate reduces infrastructure management.",
        ],
      },
    ],
  },

  // ============================================================
  // LESSON 7: Monitoring and Production Docker on AWS
  // ============================================================
  {
    id: "aws-07",
    order: 7,
    number: "07",
    title: "07. Monitoring and Production Docker on AWS",
    shortTitle: "Monitoring & Production",
    summary:
      "Understand Amazon CloudWatch, container logging, metrics, health checks, ECS scaling, production deployment best practices, and complete the end-to-end deployment project.",
    estimatedMinutes: 35,
    objectives: [
      "Understand AWS CloudWatch.",
      "Monitor container logs and metrics.",
      "Learn container health checks.",
      "Understand ECS service scaling.",
      "Apply production deployment and security practices.",
      "Deploy and monitor a complete Docker application on AWS.",
    ],
    sections: [
      {
        number: 1,
        title: "1. Introduction to Amazon CloudWatch",
        animationId: "07.1",
        paragraphs: [
          "Amazon CloudWatch is a monitoring service used to collect and analyze metrics, logs, and events from AWS resources.",
          "It helps teams monitor infrastructure and application performance.",
        ],
      },
      {
        number: 2,
        title: "2. Understand Container Logging",
        animationId: "07.2",
        paragraphs: [
          "Container logs help developers troubleshoot application errors.",
          "ECS can send container logs to CloudWatch Logs using the appropriate task definition logging configuration.",
          "Useful Docker command:",
        ],
        codeSnippet: {
          code: "docker logs CONTAINER_NAME",
          language: "bash",
        },
      },
      {
        number: 3,
        title: "3. Monitor CPU and Memory Usage",
        animationId: "07.3",
        paragraphs: [
          "Monitoring CPU and memory helps identify resource bottlenecks.",
          "CloudWatch provides metrics that can be used to understand application resource consumption and trigger alerts.",
        ],
      },
      {
        number: 4,
        title: "4. Understand Container Health Checks",
        animationId: "07.4",
        paragraphs: [
          "Health checks determine whether an application is functioning correctly.",
          "Docker supports health checks through Dockerfile instructions:",
        ],
        codeSnippet: {
          code: "HEALTHCHECK --interval=30s \\\n  --timeout=5s \\\n  --retries=3 \\\n  CMD curl -f http://localhost/ || exit 1",
          language: "dockerfile",
        },
        postSnippetParagraphs: [
          "A health check helps identify containers whose applications are not responding as expected.",
        ],
      },
      {
        number: 5,
        title: "5. Understand ECS Service Scaling",
        animationId: "07.5",
        paragraphs: [
          "ECS services can adjust the number of running tasks based on application demand.",
          "For example, a service can increase its task count when CPU utilization becomes high and reduce it when demand decreases.",
          "This helps maintain application availability while managing resource usage.",
        ],
      },
      {
        number: 6,
        title: "6. Production Deployment Best Practices",
        animationId: "07.6",
        paragraphs: [
          "Important practices include:",
        ],
        listItems: [
          "Use versioned Docker image tags.",
          "Store images in private ECR repositories.",
          "Use IAM Roles and least-privilege permissions.",
          "Store sensitive values securely.",
          "Configure health checks.",
          "Send logs to CloudWatch.",
          "Use private subnets for internal services.",
          "Monitor CPU and memory.",
          "Plan deployment rollback procedures.",
        ],
      },
      {
        number: 7,
        title: "7. Final Project — Deploy a Docker Application on AWS",
        animationId: "07.7",
        paragraphs: [
          "Build an end-to-end deployment using the services covered in this module.",
          "Project workflow:",
        ],
        codeSnippet: {
          code: "Local Application\n       |\n       v\n   Docker Build\n       |\n       v\n    Amazon ECR\n       |\n       v\n    Amazon ECS\n       |\n       v\n     Fargate\n       |\n       v\n  Running Application\n       |\n       v\n  Amazon CloudWatch",
          language: "text",
        },
        middleParagraphs: [
          "Complete the following tasks:",
        ],
        listItems: [
          "1. Build a Docker image for an application.",
          "2. Create an ECR repository.",
          "3. Push the image to ECR.",
          "4. Create an ECS cluster.",
          "5. Configure a task definition.",
          "6. Deploy the application using Fargate.",
          "7. Configure networking and application access.",
          "8. Verify the running application.",
          "9. Inspect application logs using CloudWatch.",
          "10. Test application health and troubleshoot failures.",
        ],
        closingParagraphs: [
          "The final objective is to understand how Docker images are stored, deployed, executed, and monitored using AWS services.",
        ],
      },
    ],
  },

  // ============================================================
  // LESSON 8: Amazon S3 – Simple Storage Service
  // ============================================================
  {
    id: "aws-08",
    order: 8,
    number: "08",
    title: "08. Amazon S3 – Simple Storage Service",
    shortTitle: "Amazon S3",
    summary:
      "Learn scalable object storage with Amazon S3: buckets and objects, CLI operations, storage classes, security and bucket policies, versioning, lifecycle management, and static website hosting.",
    objectives: [
      "Understand why scalable object storage like Amazon S3 is needed.",
      "Learn how buckets, objects, keys, and metadata are structured.",
      "Create buckets and upload, download, and list objects with the AWS CLI.",
      "Compare S3 storage classes and access management controls.",
      "Understand versioning, lifecycle management, static website hosting, and real-world use cases.",
    ],
    sections: [
      {
        number: 0,
        title: "Introduction",
        paragraphs: [
          "Imagine building an application where users upload profile pictures, documents and videos. Storing all these files on your application server can become difficult as the application grows.",
          "Amazon S3 (Simple Storage Service) solves this problem by providing scalable object storage. It allows you to store and retrieve files without managing physical storage infrastructure.",
        ],
      },
      {
        number: 1,
        title: "1. Why Do We Need Amazon S3?",
        animationId: "08.1",
        paragraphs: ["Traditional server storage creates challenges:"],
        listItems: [
          "Limited storage capacity.",
          "Difficult backup management.",
          "Infrastructure scaling requirements.",
          "Risk of data unavailability during server failures.",
        ],
        closingParagraphs: [
          "Amazon S3 provides durable, scalable and highly available storage for application data.",
        ],
      },
      {
        number: 2,
        title: "2. Understanding Buckets and Objects",
        animationId: "08.2",
        paragraphs: [
          "Amazon S3 stores data as objects inside containers called buckets.",
          "An object consists of:",
        ],
        listItems: [
          "Data: The actual file.",
          "Key: The object's unique name within the bucket.",
          "Metadata: Information such as file type and size.",
        ],
        codeSnippet: {
          code: "my-app-storage/\n├── images/\n│   ├── profile1.jpg\n│   └── profile2.jpg\n├── documents/\n│   └── invoice.pdf\n└── videos/\n    └── tutorial.mp4",
          language: "text",
        },
        closingParagraphs: [
          "Bucket names must be globally unique within the AWS partition, and each bucket is created in a specific AWS Region.",
        ],
      },
      {
        number: 3,
        title: "3. Creating an S3 Bucket",
        animationId: "08.3",
        paragraphs: ["To create a bucket:"],
        listItems: [
          "1. Open AWS Management Console.",
          "2. Navigate to Amazon S3.",
          "3. Select Create bucket.",
          "4. Enter a globally unique bucket name.",
          "5. Choose an AWS Region.",
          "6. Configure security settings.",
          "7. Create the bucket.",
        ],
        closingParagraphs: ["The bucket is now ready to store objects."],
      },
      {
        number: 4,
        title: "4. Uploading and Downloading Objects",
        animationId: "08.4",
        paragraphs: [
          "Files can be managed through the AWS Console, AWS CLI, SDKs and APIs.",
          "AWS CLI examples — Upload:",
        ],
        codeSnippet: {
          code: "aws s3 cp profile.jpg s3://my-app-storage/profile.jpg",
          language: "bash",
        },
        middleParagraphs: ["Download:"],
        secondSnippet: {
          code: "aws s3 cp s3://my-app-storage/profile.jpg ./profile.jpg",
          language: "bash",
        },
        afterThirdParagraphs: ["List objects:"],
        thirdSnippet: {
          code: "aws s3 ls s3://my-app-storage/",
          language: "bash",
        },
      },
      {
        number: 5,
        title: "5. S3 Storage Classes",
        animationId: "08.5",
        paragraphs: [
          "Different files have different access requirements. S3 provides storage classes to optimize storage costs.",
        ],
        table: {
          headers: ["Storage Class", "Purpose"],
          rows: [
            ["S3 Standard", "Frequently accessed data"],
            ["S3 Intelligent-Tiering", "Changing access patterns"],
            ["S3 Standard-IA", "Infrequently accessed data"],
            ["S3 One Zone-IA", "Infrequently accessed data in one Availability Zone"],
            ["S3 Glacier Instant Retrieval", "Archive data requiring rapid retrieval"],
            ["S3 Glacier Flexible Retrieval", "Archive data with flexible retrieval times"],
            ["S3 Glacier Deep Archive", "Long-term archival storage"],
          ],
        },
        closingParagraphs: [
          "Example: Store active images in S3 Standard and historical backups in S3 Glacier Deep Archive.",
        ],
      },
      {
        number: 6,
        title: "6. Security and Access Management",
        animationId: "08.6",
        paragraphs: [
          "Amazon S3 provides multiple ways to control access.",
        ],
        listItems: [
          "Bucket Policies: JSON-based policies that define who can access bucket resources.",
          "IAM Permissions: Control which AWS users and roles can perform operations.",
          "Block Public Access: Helps prevent accidental public exposure of data.",
        ],
        postSnippetParagraphs: ["Example bucket policy:"],
        codeSnippet: {
          code: '{\n  "Version": "2012-10-17",\n  "Statement": [\n    {\n      "Effect": "Allow",\n      "Principal": {\n        "AWS": "arn:aws:iam::123456789012:root"\n      },\n      "Action": "s3:GetObject",\n      "Resource": "arn:aws:s3:::my-app-storage/*"\n    }\n  ]\n}',
          language: "json",
        },
        closingParagraphs: [
          "Always follow the principle of least privilege when granting access.",
        ],
      },
      {
        number: 7,
        title: "7. Versioning and Lifecycle Management",
        animationId: "08.7",
        paragraphs: [
          "Versioning: Maintains multiple versions of objects, helping recover files after accidental overwrites or deletions.",
          "Lifecycle Management: Automatically transitions objects between storage classes or expires them based on defined rules.",
          "Example:",
        ],
        listItems: [
          "Recently uploaded files remain in S3 Standard.",
          "Older files move to S3 Standard-IA.",
          "Long-term backups move to S3 Glacier.",
        ],
      },
      {
        number: 8,
        title: "8. Static Website Hosting",
        animationId: "08.8",
        paragraphs: [
          "Amazon S3 can host static websites containing HTML, CSS, JavaScript and images.",
          "Example:",
        ],
        codeSnippet: {
          code: "portfolio/\n├── index.html\n├── style.css\n├── script.js\n└── images/",
          language: "text",
        },
        closingParagraphs: [
          "After configuring static website hosting, S3 can serve the website's content. CloudFront can be used for production delivery with HTTPS.",
        ],
      },
      {
        number: 9,
        title: "9. Real-World Use Cases",
        animationId: "08.9",
        listItems: [
          "Application file storage.",
          "Database and application backups.",
          "Static website hosting.",
          "Media storage.",
          "Data lakes.",
          "Application log storage.",
        ],
      },
    ],
  },

  // ============================================================
  // LESSON 9: AWS Lambda Functions
  // ============================================================
  {
    id: "aws-09",
    order: 9,
    number: "09",
    title: "09. AWS Lambda Functions",
    shortTitle: "AWS Lambda Functions",
    summary:
      "Learn serverless compute with AWS Lambda: functions, handlers, triggers and event sources, IAM execution roles, environment variables, CloudWatch monitoring, scaling, and EC2 comparison.",
    objectives: [
      "Understand serverless computing and why AWS Lambda is useful.",
      "Learn the components of a Lambda function and create a Python handler.",
      "Explore event sources and triggers such as S3, API Gateway, EventBridge, SQS, SNS, and DynamoDB Streams.",
      "Apply IAM execution roles, environment variables, and CloudWatch logging.",
      "Compare Amazon EC2 and AWS Lambda for real-world workloads.",
    ],
    sections: [
      {
        number: 0,
        title: "Introduction",
        paragraphs: [
          "Imagine an application where users upload profile pictures. Whenever an image is uploaded, you want to automatically resize it.",
          "Instead of maintaining a continuously running server for this task, you can use AWS Lambda.",
          "AWS Lambda is a serverless compute service that executes code in response to events without requiring you to manage servers.",
        ],
      },
      {
        number: 1,
        title: "1. Why Do We Need AWS Lambda?",
        animationId: "09.1",
        paragraphs: ["Traditional server management involves:"],
        listItems: [
          "Provisioning servers.",
          "Installing software and runtimes.",
          "Managing availability.",
          "Configuring scaling.",
          "Monitoring infrastructure.",
        ],
        closingParagraphs: [
          "AWS Lambda simplifies this by managing the underlying infrastructure while developers focus on application code.",
          "You pay based on requests and execution duration, subject to AWS pricing.",
        ],
      },
      {
        number: 2,
        title: "2. Understanding Serverless Computing",
        animationId: "09.2",
        paragraphs: [
          "Serverless does not mean servers don't exist. It means developers do not manage the underlying servers.",
          "AWS manages infrastructure, scaling and execution environments.",
          "Example workflow:",
        ],
        listItems: [
          "1. A customer places an order.",
          "2. An event triggers a Lambda function.",
          "3. Lambda processes the order.",
          "4. The result is stored in a database.",
          "5. A confirmation notification is sent.",
        ],
      },
      {
        number: 3,
        title: "3. Understanding Lambda Functions",
        animationId: "09.3",
        paragraphs: [
          "A Lambda function is a piece of code executed when an event or direct invocation occurs.",
          "A Lambda function includes:",
        ],
        listItems: [
          "Function Name: Identifies the function.",
          "Runtime: Programming language environment.",
          "Handler: Entry point of the function.",
          "Code: Application logic.",
          "Execution Role: IAM permissions.",
          "Configuration: Memory, timeout and environment variables.",
        ],
        closingParagraphs: [
          "Lambda supports runtimes such as Python, Node.js and Java.",
        ],
      },
      {
        number: 4,
        title: "4. Creating a Lambda Function",
        animationId: "09.4",
        paragraphs: ["Steps:"],
        listItems: [
          "1. Open AWS Management Console.",
          "2. Navigate to AWS Lambda.",
          "3. Select Create function.",
          "4. Choose Author from scratch.",
          "5. Enter a function name.",
          "6. Select a runtime, such as Python.",
          "7. Configure an execution role.",
          "8. Create and deploy the function.",
          "9. Test the function.",
        ],
        middleParagraphs: ["Example Python function:"],
        codeSnippet: {
          code: 'import json\n\ndef lambda_handler(event, context):\n    return {\n        "statusCode": 200,\n        "body": json.dumps({\n            "message": "Hello from AWS Lambda!"\n        })\n    }',
          language: "python",
        },
        closingParagraphs: [
          "Here: lambda_handler is the entry point, event contains invocation data, context provides execution information, and the function returns a response.",
        ],
      },
      {
        number: 5,
        title: "5. Lambda Triggers and Event Sources",
        animationId: "09.5",
        paragraphs: [
          "Lambda functions can be triggered by events from other AWS services.",
        ],
        table: {
          headers: ["AWS Service", "Example"],
          rows: [
            ["Amazon S3", "File uploaded"],
            ["API Gateway", "HTTP request received"],
            ["EventBridge", "Scheduled event"],
            ["Amazon SQS", "Message received"],
            ["Amazon SNS", "Notification published"],
            ["DynamoDB Streams", "Database record changed"],
          ],
        },
        middleParagraphs: ["Example: S3 and Lambda Integration"],
        listItems: [
          "1. A user uploads an image to S3.",
          "2. S3 generates an object-created event.",
          "3. The event invokes Lambda.",
          "4. Lambda resizes the image.",
          "5. The processed image is stored in S3.",
        ],
      },
      {
        number: 6,
        title: "6. IAM Execution Roles",
        animationId: "09.6",
        paragraphs: [
          "Lambda needs permissions to access other AWS services.",
          "An IAM execution role provides these permissions.",
          "For example, a Lambda function processing S3 files may need:",
        ],
        listItems: [
          "s3:GetObject to read files.",
          "s3:PutObject to upload processed files.",
          "CloudWatch Logs permissions to write logs.",
        ],
        closingParagraphs: [
          "Always follow the principle of least privilege. Give functions only the permissions they require.",
        ],
      },
      {
        number: 7,
        title: "7. Environment Variables",
        animationId: "09.7",
        paragraphs: [
          "Environment variables store configuration values separately from application code.",
          "Example:",
        ],
        codeSnippet: {
          code: "ENVIRONMENT = production\nBUCKET_NAME = my-app-storage",
          language: "text",
        },
        middleParagraphs: ["Access them in Python:"],
        secondSnippet: {
          code: 'import os\n\nbucket_name = os.environ.get("BUCKET_NAME")',
          language: "python",
        },
        closingParagraphs: [
          "Do not store sensitive credentials as ordinary plaintext environment variables. Use AWS Secrets Manager or Systems Manager Parameter Store.",
        ],
      },
      {
        number: 8,
        title: "8. Monitoring with CloudWatch",
        animationId: "09.8",
        paragraphs: [
          "Amazon CloudWatch helps monitor Lambda functions.",
          "It provides:",
        ],
        listItems: [
          "Execution logs.",
          "Error information.",
          "Invocation counts.",
          "Execution duration.",
          "Memory and throttling metrics.",
        ],
        middleParagraphs: ["Example:"],
        codeSnippet: {
          code: 'import logging\n\nlogger = logging.getLogger()\nlogger.setLevel(logging.INFO)\n\ndef lambda_handler(event, context):\n    logger.info("Lambda function started")\n\n    return {\n        "statusCode": 200,\n        "body": "Function executed successfully"\n    }',
          language: "python",
        },
        closingParagraphs: [
          "Logs can be viewed through CloudWatch Logs when the function has the required permissions.",
        ],
      },
      {
        number: 9,
        title: "9. Lambda Scaling and Limitations",
        animationId: "09.9",
        paragraphs: [
          "Lambda automatically scales concurrent executions based on incoming requests, subject to AWS concurrency limits.",
          "Important configuration options include:",
        ],
        listItems: [
          "Memory allocation.",
          "Execution timeout.",
          "Ephemeral storage.",
          "Concurrency settings.",
          "Deployment package size.",
        ],
        closingParagraphs: [
          "Choose appropriate configurations based on workload requirements.",
        ],
      },
      {
        number: 10,
        title: "10. EC2 vs AWS Lambda",
        animationId: "09.10",
        table: {
          headers: ["Feature", "Amazon EC2", "AWS Lambda"],
          rows: [
            ["Compute", "Virtual servers", "Serverless functions"],
            ["Management", "Customer manages instances", "AWS manages infrastructure"],
            ["Execution", "Can run continuously", "Runs when invoked"],
            ["Scaling", "Customer-configured or automated", "Automatic, subject to limits"],
            ["Billing", "Instance usage", "Requests and execution duration"],
            ["Best For", "Long-running applications", "Event-driven tasks"],
          ],
        },
        closingParagraphs: [
          "Example: Use EC2 for a continuously running backend and Lambda for processing images whenever users upload them.",
        ],
      },
      {
        number: 11,
        title: "11. Real-World Use Cases",
        animationId: "09.11",
        listItems: [
          "Image processing.",
          "API backends.",
          "Order processing.",
          "Notification systems.",
          "Scheduled tasks.",
          "Data processing.",
          "Application automation.",
        ],
      },
    ],
  },
];
