/** Project detail data, shared by the project page (client) and its metadata/sitemap (server). */

export interface Project {
  id: string;
  name: string;
  description: string;
  fullDescription: string;
  image: string;
  technologies: string[];
  category?: string;
  date?: string;
  liveUrl?: string;
  githubUrl?: string;
  otherLinks?: { label: string; url: string }[];
  features?: string[];
  additionalImages?: string[];
  /** Hidden from the portfolio (kept here so it can be brought back) */
  hidden?: boolean;
}

export const projects: Record<string, Project> = {
  "flight-deck-theme": {
    id: "flight-deck-theme",
    name: "Air Canada Flight Deck",
    description: "A fan-made VS Code extension that turns your editor into a flight deck",
    fullDescription:
      "Air Canada Flight Deck is an independent, fan-made Visual Studio Code extension (not affiliated with or endorsed by Air Canada). It ships three colour themes in the 2017 livery and aviation-themed file icons, plus a Flight Deck panel in the activity bar. Focus sessions are framed as flights: pick a departure and arrival airport and a block length, and the plane flies the arc as the timer runs down. A per-workspace Flight Plan keeps a to-do list, and the Meetings panel delivers reminders five minutes before a meeting with an incoming card, a VS Code notification, and an airliner that tows the meeting across a night sky beside the editor. There is no calendar sync or sign-in, and nothing leaves your machine.",
    image: "/imgs/projects/flightdeck-hero.png",
    technologies: ["VS Code Extension API", "TypeScript", "Webviews", "Colour Themes", "File Icon Themes"],
    category: "Developer Tools",
    date: "November 2026",
    githubUrl: "https://github.com/MHUZAIFA/aircanada_vscode_theme",
    otherLinks: [
      { label: "VS Code Marketplace", url: "https://marketplace.visualstudio.com/items?itemName=MHuzaifa.air-canada-flight-deck-theme" },
    ],
    features: [
      "Three Colour Themes: Editor themes inspired by the 2017 livery.",
      "Aviation File Icons: A custom file icon theme with aviation-inspired icons.",
      "Focus Timer as a Flight: Choose departure and arrival airports and a 25, 50, 90 minute or custom block; the plane flies the route as time runs down, with distance flown, ETA, extend, pause and cancel.",
      "Status Bar Tracker: Your flight follows you in the status bar of every open VS Code window, with quick actions on hover.",
      "Flight Plan: A per-workspace to-do list kept in VS Code storage, never in your repository.",
      "Meetings by Plane: Meeting reminders with Join, Snooze and Dismiss, a notification, and an animated fly-by five minutes before start.",
      "Private by Design: No calendar sync, no sign-in, and nothing leaves your machine.",
    ],
    additionalImages: [
      "/imgs/projects/flightdeck-workspace.png",
      "/imgs/projects/flightdeck-panel-dark.png",
      "/imgs/projects/flightdeck-panel-light.png",
      "/imgs/projects/flightdeck-hero.png",
      "/imgs/projects/flightdeck-gate-card.png",
      "/imgs/projects/flightdeck-flight-plan.png",
    ],
  },
  "git101-hackdecouverte": {
    id: "git101-hackdecouverte",
    name: "Git 101 · HackDécouverte 2026",
    description: "A bilingual beginner workshop on Git, GitHub and VS Code",
    fullDescription:
      "Git 101 is a bilingual (English/French) workshop deck built for HackDécouverte 2026 participants at Concordia University. Across 20 slides it takes complete beginners from installing VS Code and Git, through creating a GitHub account and repository and inviting teammates, all the way to opening and merging their first pull request.",
    image: "/imgs/projects/git101-og.jpg",
    technologies: ["HTML", "CSS", "JavaScript", "Git", "GitHub", "VS Code"],
    category: "Education & Workshops",
    date: "November 2026",
    liveUrl: "https://git101-hackdecouverte2026.vercel.app/",
    githubUrl: "https://github.com/MHUZAIFA/git101_hackdecouverte_2026",
    features: [
      "Bilingual: Every slide is presented in both English and French.",
      "Zero to Pull Request: 20 slides covering VS Code, Git, GitHub accounts, repositories, collaboration and pull requests.",
      "Beginner-Friendly: Written for hackathon participants using Git for the first time.",
      "Web-Based Deck: Runs in the browser with no install, so participants can follow along on their own laptops.",
    ],
    additionalImages: [
      "/imgs/projects/git101-og.jpg",
      "/imgs/projects/git101-screenshot.jpg",
    ],
  },
  "nlmeans-denoising": {
    id: "nlmeans-denoising",
    name: "Non-Local Means Image Denoising",
    description: "Python implementation and evaluation of the NL-means denoising algorithm",
    fullDescription:
      "Course project for COMP 6771 Image Processing at Concordia University, built with Masoumeh Farokhpour. It implements the Non-Local Means algorithm from \"A non-local algorithm for image denoising\" (Buades, Coll & Morel, CVPR 2005), which exploits the self-similarity of natural images by averaging pixels weighted by the similarity of their surrounding patches. The project runs six experiments comparing NL-means against Gaussian, anisotropic diffusion (Perona-Malik), total variation (ROF) and Yaroslavsky neighborhood filters. On the Lena image with Gaussian noise (sigma = 20), NL-means reached 31.28 dB PSNR and 0.8006 SSIM, the best of all methods tested.",
    image: "/imgs/projects/nlmeans-high-noise.jpg",
    technologies: ["Python", "NumPy", "Image Processing", "Computer Vision", "PSNR / SSIM"],
    category: "Image Processing",
    date: "April 2026",
    githubUrl: "https://github.com/MHUZAIFA/COMP-6771-image-processing",
    features: [
      "NL-means Implementation: 7x7 similarity patches, 21x21 search window and a noise-adaptive filtering parameter.",
      "Method Comparison: Benchmarked against Gaussian, anisotropic diffusion, total variation and neighborhood filters.",
      "Method Noise Analysis: Visualizes what each filter removes from the image.",
      "Parameter Study: Tests sensitivity to the filtering parameter, patch size and window size.",
      "Noise Level Study: Measures performance across noise levels from sigma = 10 to 50.",
      "Best-in-Test Results: 31.28 dB PSNR and 0.8006 SSIM at sigma = 20, ahead of every baseline.",
    ],
    additionalImages: [
      "/imgs/projects/nlmeans-high-noise.jpg",
      "/imgs/projects/nlmeans-comparison.jpg",
      "/imgs/projects/nlmeans-parameters.png",
    ],
  },
  "pure-black-theme": {
    id: "pure-black-theme",
    name: "Pure Black Theme",
    description: "A borderless, pure black colour theme for Visual Studio Code",
    fullDescription:
      "MHuzaifa Pure Black Theme is a sleek, minimalist dark theme for Visual Studio Code, published on the Visual Studio Marketplace. It gives every panel and editor a pure black background with no borders, for a clean, distraction-free coding environment.",
    image: "/imgs/projects/pureblack.png",
    technologies: ["VS Code Extension", "Colour Theme", "JSON"],
    category: "Developer Tools",
    date: "April 2026",
    githubUrl: "https://github.com/MHUZAIFA/pure-black-theme",
    otherLinks: [
      { label: "VS Code Marketplace", url: "https://marketplace.visualstudio.com/items?itemName=MHuzaifa.mhuzaifa-pure-black-theme" },
    ],
    features: [
      "Pure Black Background: Complete black interface across all panels and editors.",
      "High Contrast: White text on black for optimal readability.",
      "Borderless Design: Transparent borders and outlines for a seamless look.",
      "Syntax Highlighting: A carefully chosen palette across programming languages.",
      "Minimal UI: Less visual clutter for focused coding sessions.",
    ],
    additionalImages: [
      "/imgs/projects/pureblack.png",
      "/imgs/projects/pureblack-icon.png",
    ],
  },
  "bpmn-studio": {
    id: "bpmn-studio",
    name: "BPMN Studio",
    description: "AI-powered tool that converts natural language prompts into BPMN diagrams",
    fullDescription:
      "BPMN Studio lets teams design, version and deploy BPMN 2.0 processes from plain language. An LLM served through the Groq API generates valid BPMN XML from a prompt, which users refine in a bpmn-js modeler. Processes get git-like branching and merging, a full version history, and a structural diff that shows added, removed and modified elements between versions. The app is multi-tenant with organization-scoped data, role-based access control (Owner, Admin, Editor, Viewer) enforced on the backend, AES-256-CBC encryption of all stored BPMN XML, audit logging, per-user and per-organization rate limits, and one-click deployment to the Flowable process engine.",
    image: "/imgs/projects/bpmn-studio.jpg",
    technologies: ["Next.js 15", "TypeScript", "Tailwind CSS", "Zustand", "bpmn-js", "MongoDB", "Mongoose", "JWT", "Groq API", "LLaMA", "Flowable", "Docker"],
    category: "AI & Automation",
    date: "March 2026",
    liveUrl: "https://bpmn-studio.vercel.app",
    githubUrl: "https://github.com/MHUZAIFA/bpmn-studio",
    features: [
      "AI BPMN Generation: Generates valid BPMN 2.0 XML from natural language prompts.",
      "Git-Like Branching: Create, switch and merge branches per process.",
      "Version Control & Diff: Full version history with structural comparison between versions.",
      "Multi-Tenant RBAC: Organization-scoped data with Owner, Admin, Editor and Viewer roles enforced on the backend.",
      "Encrypted Storage: AES-256-CBC encryption for all BPMN XML.",
      "Flowable Deployment: One-click deployment to the Flowable process engine.",
      "Audit Logging & Rate Limiting: Every action logged with context, with per-user and per-organization limits.",
    ],
  },
  doable: {
    hidden: true,
    id: "doable",
    name: "Doable",
    description: "AI-powered app that builds personalized activity itineraries",
    fullDescription:
      "Doable is an AI-powered app that builds personalized, activity-based itineraries using your location, weather, schedule, budget and transport mode. Just say what you're in the mood for (indoor, outdoor, food, or chill) and get real-time plans tailored to your vibe, along with nearby activities, restaurants and experiences.",
    image: "/imgs/projects/doable-banner.jpg",
    technologies: ["Next.js", "TypeScript", "React", "Tailwind CSS", "Radix UI", "AI"],
    category: "Lifestyle & Discovery",
    date: "April 2025",
    githubUrl: "https://github.com/MHUZAIFA/Doable",
    features: [
      "Personalized Itineraries: Plans built from your location, weather, schedule, budget and transport mode.",
      "Mood-Based Planning: Choose indoor, outdoor, food or chill and get matching suggestions.",
      "Nearby Discovery: Find activities, restaurants and experiences near you.",
      "Accounts & Settings: Sign-up, login, a dashboard and user preferences.",
    ],
    additionalImages: [
      "/imgs/projects/doable-banner.jpg",
      "/imgs/projects/doable-logo.png",
    ],
  },
  "ai-bots": {
    id: "ai-bots",
    name: "AI_Bots",
    description: "Applied AI project featuring comparative analysis of ML models and CNN-based image classification",
    fullDescription:
      "AI_Bots is a comprehensive Applied AI project (COMP-6721) developed by Team AI_Bots. This project consists of two main phases: Phase 1 focuses on a detailed comparative analysis of classical machine learning models (SVM, Decision Trees, and Random Forests) on benchmark datasets, including data preprocessing, hyperparameter tuning, and comprehensive evaluation across multiple metrics. Phase 2 involves the development and training of a custom Convolutional Neural Network (CNN) on the MNIST dataset, focusing on model design, training pipelines, and performance evaluation with visualizations including accuracy and loss curves. The project demonstrates expertise in both classical machine learning and deep learning approaches, with detailed Jupyter notebooks, comprehensive reports, and well-documented code.",
    image: "/imgs/projects/ai.png",
    technologies: ["Python", "Machine Learning", "Deep Learning", "CNN", "SVM", "Decision Trees", "Random Forests", "TensorFlow", "PyTorch", "scikit-learn", "Jupyter Notebook"],
    category: "Machine Learning & AI",
    date: "May 29, 2025 - Jun 22, 2025",
    githubUrl: "https://github.com/MHUZAIFA/COMP-6721-Applied-AI",
    features: [
      "Phase 1 - Comparative Analysis: Detailed evaluation of SVM, Decision Trees, and Random Forests on benchmark datasets with comprehensive metrics including accuracy, precision, and recall.",
      "Data Preprocessing: Advanced data preprocessing techniques including feature engineering, normalization, and handling missing values for optimal model performance.",
      "Hyperparameter Tuning: Systematic hyperparameter optimization to achieve best model performance across different algorithms.",
      "Phase 2 - CNN Image Classification: Development and training of a custom Convolutional Neural Network on the MNIST dataset for handwritten digit recognition.",
      "Model Design: Custom CNN architecture design with proper layer configurations, activation functions, and optimization strategies.",
      "Performance Visualization: Comprehensive visualizations including accuracy/loss curves, confusion matrices, and performance metrics for model evaluation.",
      "Jupyter Notebooks: Well-documented Jupyter notebooks with detailed explanations, code comments, and step-by-step analysis for both phases.",
      "Team Collaboration: Collaborative project with clear task distribution and contributions from team members Shurrab Mohammed, Oleksandr Yasinovskyy, and Huzaifa Mohammed.",
      "Comprehensive Reports: Detailed project reports (PDF) documenting methodology, results, analysis, and future work ideas for both phases.",
      "Future Work Extensions: Proposed extensions including XGBoost integration, SVM with RBF kernels, deeper CNN architectures, and data augmentation techniques.",
    ],
  },
  "ai-report-workflow": {
    id: "ai-report-workflow",
    name: "AI-Driven Report Generation Workflow",
    description: "An automated reporting system built using n8n that generates reports using natural language prompts",
    fullDescription:
      "The AI-Driven Report Generation Workflow is an automated reporting system built using n8n that allows users to generate reports using natural language prompts. Users can request reports on demand, preview the generated content, and send finalized reports via email. The workflow securely retrieves data from external APIs using Bearer token authentication and query parameters. The collected data is processed, analyzed, and summarized using AI to produce clear and structured reports. This solution reduces manual reporting effort while giving users full control over report generation and delivery.",
    image: "/imgs/projects/n8nReportWithAI.png",
    technologies: ["n8n", "Automation", "AI Prompt Processing", "REST APIs", "Bearer Token Authentication", "Query Parameters", "Workflow Orchestration", "Email Services", "Webhook Triggers"],
    category: "Automation / Reporting",
    date: "December 2024",
    githubUrl: "https://github.com/example/ai-report-workflow",
    features: [
      "Prompt-Based Report Generation: Users can generate reports by providing natural language prompts, making report creation intuitive and accessible.",
      "Secure API Data Retrieval: Fetches data from external APIs using Bearer token authentication and query parameters, ensuring secure and flexible data access.",
      "Data Processing: Processes and aggregates API responses before report creation, ensuring clean and organized data for analysis.",
      "AI-Powered Summarization: Uses AI to convert raw data into readable and meaningful reports, transforming complex data into actionable insights.",
      "Report Preview: Allows users to preview generated reports before sending them, ensuring quality and accuracy before delivery.",
      "User Approval Flow: Reports are only sent after user confirmation, giving users full control over the report generation and delivery process.",
      "Email Delivery: Sends finalized reports automatically via email, streamlining the distribution process and ensuring timely delivery.",
      "On-Demand Execution: Reports can be generated anytime through user input, providing flexibility and immediate access to insights.",
      "Error Handling: Handles API failures, invalid tokens, and missing parameters gracefully, ensuring robust and reliable operation.",
      "Scalable Design: Easily extendable to support additional APIs and report formats, allowing for future growth and customization.",
    ],
    additionalImages: [
      "/imgs/projects/n8nlogo.png",
      "/imgs/projects/n8nReportWithAI.png",
      "/imgs/projects/n8nReport.png"
    ],
  },
  metricstics: {
    id: "metricstics",
    name: "Metricstics",
    description: "Your Statistical Calculator - A Python-based statistical calculator with a sleek Tkinter GUI",
    fullDescription:
      "Welcome to METRICSTICS, a Python-based statistical calculator with a sleek Tkinter GUI. METRICSTICS not only computes standard statistical measures but also provides an intuitive interface for loading and storing session information. It features a beautiful dark theme, ensuring a pleasant user experience. METRICSTICS helps in calculating descriptive statistics. The purpose of descriptive statistics is to quantitatively describe a collection of data by measures of central tendency, measures of frequency, and measures of variability. The system calculates essential statistical values including minimum (m), maximum (M), mode (o), median (d), mean (μ), Mean Absolute Deviation (MAD), and Standard Deviation (σ).",
    image: "/imgs/projects/metricsticsBg.png",
    technologies: ["Python", "Tkinter", "Statistics", "Data Analysis", "MVC Pattern", "GUI"],
    category: "Productivity & Utilities",
    date: "November 2023",
    // liveUrl: "https://example.com",
    githubUrl: "https://github.com/MHUZAIFA/METRICSTICS",
    features: [
      "Calculate statistics: Calculate essential statistical measures including min, max, mean, median, mode, MAD, and standard deviation.",
      "User-friendly GUI: Built with Tkinter providing an intuitive and modern interface for statistical calculations.",
      "Sleek dark theme: Features a beautiful dark theme for a modern and comfortable user experience.",
      "Multiple input methods: Input data through keyboard, file upload, or the interactive randomizer button.",
      "Session management: Convenient store and load functionality for your statistical sessions effortlessly.",
      "MVC design pattern: Follows the Model-View-Controller design pattern for a clean and modular code structure.",
    ],
    additionalImages: [
      "/imgs/projects/metricsticsBg.png",
      "/imgs/projects/metricstics.png"
    ],
  },
  mytasks: {
    id: "mytasks",
    name: "MyTasks",
    description: "A user-friendly cross-platform to-do application for efficiently managing and tracking day-to-day activities",
    fullDescription:
      "MyTasks is a user-friendly to-do application designed to efficiently manage and track day-to-day activities. Whether you're on your smartphone, tablet, or computer, MyTasks provides a seamless experience with its cross-platform, cloud-based progressive web application. Built with Angular and Firebase, MyTasks offers a modern, intuitive interface for effortless task management. As a progressive web application, MyTasks doesn't require installation from an app store - simply visit the web app on your preferred browser to get started.",
    image: "/imgs/projects/todobg.png",
    technologies: ["Angular", "PWA", "Cross Platform", "Cloud-Based", "Firebase", "TypeScript", "Progressive Web App"],
    category: "Productivity & Tracking",
    date: "December 2022",
    liveUrl: "https://ha-todo.web.app",
    githubUrl: "https://github.com/MHUZAIFA/MyTasks",
    features: [
      "Cross-Platform Compatibility: Access MyTasks from any device - smartphone, tablet, or computer for a seamless experience across all your devices.",
      "Cloud-Based Storage: Store your tasks securely in the cloud for easy access and synchronization across all your devices in real-time.",
      "Intuitive Interface: User-friendly design with a clean and modern interface for effortless task management and navigation.",
      "Task Organization: Categorize tasks, set priorities, and track progress easily with powerful organizational features.",
      "Progressive Web App: No installation required - access MyTasks directly from your web browser with app-like functionality.",
      "Offline Support: Continue managing your tasks even when offline, with automatic synchronization when connection is restored.",
      "Real-Time Synchronization: Changes sync instantly across all your devices, ensuring your task list is always up to date.",
    ],
    additionalImages: [
      "/imgs/projects/todobg.png",
      "/imgs/projects/todomb.png",
      "/imgs/projects/todo.png"
    ],
  },
  snkrs: {
    id: "snkrs",
    name: "SNKRS",
    description: "An online e-commerce web application for browsing and buying sneakers",
    fullDescription:
      "SNKRS is an online e-commerce web application for browsing and buying sneakers. A cross platform progressive e-commerce web application for purchasing sneakers. Users can view, search and filter from a wide range of sneakers to find the sneaker of their choice. LoggedIn users can review, wishlist, buy and track their orders. From browsing to checkout this application delivers the best in class user experience.",
    image: "/imgs/projects/snkrsbg.png",
    technologies: ["E-Commerce", "PWA", "Cross Platform", "Shopping Cart", "Order Tracking", "User Authentication", "Responsive Design"],
    category: "E-Commerce",
    date: "May 2022",
    liveUrl: "https://mhuzaifa.github.io/snkrs/",
    githubUrl: "https://github.com/MHUZAIFA/snkrs",
    additionalImages: [
      "/imgs/projects/snkrsbg.png",
      "/imgs/projects/snkrsmb.png",
      "/imgs/projects/snkrs.png"
    ],
    features: [
      "Cross-Platform: Progressive web application (PWA) accessible across devices.",
      "Browsing and Shopping: Users can browse a diverse catalog of sneakers.",
      "Search and Filtering: Enables users to search for specific sneakers and apply filters.",
      "User Authentication: Secure login and registration functionality.",
      "User Interaction: Logged-in users can add reviews, wishlist items, purchase sneakers, and track their orders.",
      "Checkout Process: Smooth and intuitive checkout experience for completing purchases.",
      "Responsive Design: Ensures usability and functionality across various screen sizes.",
      "Performance: Optimized for speed and efficiency, providing a seamless user experience.",
      "Accessibility: Designed to be accessible to users with disabilities.",
      "Security: Implements best practices to safeguard user data and transactions.",
    ],
  },
  helpdesk: {
    hidden: true,
    id: "helpdesk",
    name: "Helpdesk",
    description: "A web application for requesting for an asset or raising an issue",
    fullDescription:
      "Helpdesk is a cross platform cloud-based progressive web application for fullfilling user requests and resolving issues raised by an user. It allows users to manage their requests/issues from a laptop, tablet and computer.",
    image: "/imgs/projects/crm.png",
    technologies: ["PWA", "Support", "Cloud-Based", "Issue Tracking", "Request Management"],
    category: "Support",
    date: "Feb 2022",
    liveUrl: "https://example.com",
    githubUrl: "https://github.com/example/helpdesk",
  },
  recyclevision: {
    id: "recyclevision",
    name: "RecycleVision",
    description: "A mobile application that simplifies waste sorting using ML/AI-powered object detection and classification",
    fullDescription:
      "RecycleVision is an application developed as part of the SOEN 6751 HCI course. This mobile application simplifies the process of waste sorting by leveraging machine learning and artificial intelligence technologies. The application integrates with the Hugging Face API to provide advanced object detection and classification capabilities, allowing users to identify different types of waste materials accurately. By combining ML/AI-powered image recognition with visual cues and gamification, RecycleVision engages users and increases their confidence in waste disposal practices. The application uses computer vision models from Hugging Face to detect and classify waste objects in real-time, providing instant feedback and guidance on proper waste sorting, thereby reducing confusion and increasing accuracy in waste disposal.",
    image: "/imgs/projects/RecycleVision.png",
    technologies: ["Mobile", "Machine Learning", "Artificial Intelligence", "Hugging Face API", "Object Detection", "Image Classification", "Computer Vision", "HCI", "Gamification", "React Native"],
    category: "Mobile Application",
    date: "Feb 18, 2024 - May 1, 2024",
    liveUrl: "https://example.com",
    githubUrl: "https://github.com/example/recyclevision",
    features: [
      "ML/AI-Powered Object Detection: Leverages Hugging Face API's advanced machine learning models to detect waste objects in real-time from camera input, providing accurate identification of different waste materials.",
      "Intelligent Waste Classification: Uses AI classification models to categorize detected waste into appropriate recycling categories (recyclable, compostable, hazardous, etc.) with high accuracy.",
      "Hugging Face API Integration: Seamlessly integrates with Hugging Face's pre-trained computer vision models for robust and reliable object detection and classification without requiring local model training.",
      "Real-Time Image Processing: Processes camera images instantly to provide immediate feedback on waste classification, enabling users to make quick sorting decisions.",
      "Visual Cues for Waste Sorting: The application uses visual cues to enhance user confidence and engagement in waste-sorting practices. This feature helps users to identify and sort waste correctly.",
      "Emotional Satisfaction: The application is designed to impact the user's emotional response positively. It provides satisfaction to users by enabling them to dispose of waste effectively and correctly.",
      "Gamification of Waste Sorting: The application incorporates gamification elements to encourage habitual correct waste sorting. This feature makes the waste sorting process more engaging and fun for users.",
      "Environmental Awareness: The application aims to increase user's environmental awareness. It tracks the user's waste sorting practices before and after using the application, providing insights into their contribution to broader environmental practices.",
      "Confidence Building: By providing accurate AI-powered classifications, the application builds user confidence in waste sorting decisions, reducing uncertainty and improving sorting accuracy.",
    ],
  },
};

/** Projects that are shown on the site (hidden ones are skipped). */
export const visibleProjectIds = Object.keys(projects).filter((key) => !projects[key].hidden);
