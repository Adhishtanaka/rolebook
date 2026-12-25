## Table of company practices
The last column tells you how much to trust it. “Self-reported” means the company measured itself. “Vendor product” means the company sells or publishes the tool. “Company paper” means a research paper with company authors. “Interview or press” means the facts come through a news site or interview.

| Step | Company | Practice | Source | Date | Type |
|---|---|---|---|---|---|
| 1. Problem and requirements | Amazon (AWS) | AI drafts requirements, whole team checks them (AI-DLC) | AWS DevOps blog | Jul 2025 | Vendor product |
| 1. Problem and requirements | Uber | AI first-pass review of requirements documents | Uber blog | May 2026 | Self-reported |
| 2. Use cases | Thoughtworks | Experiment: test cases from user stories | Thoughtworks blog | Jul 2025 | Self-reported |
| 3. Data modelling | Amazon (AWS) | AI data modelling from access patterns | AWS Database blog | Jul 2025 | Vendor product |
| 3. Data modelling | Amazon (AWS) | Test the AI data model on a local database | AWS Database blog | Nov 2025 | Vendor product |
| 4. Design document and review | Cloudflare | AI checks technical designs against written rules | Cloudflare blog | Aug 2026 | Self-reported |
| 5. User interface (UI) | Uber | AI writes design specs from Figma | Uber blog | Mar 2026 | Self-reported |
| 5. User interface (UI) | Airbnb | Prototype first, fewer hand-offs | Latent Space interview | Oct 2026 | Interview or press |
| 5. User interface (UI) | GitHub (Microsoft) | AI triage of accessibility feedback | GitHub blog | Mar 2026 | Self-reported |
| 6. Security and threat modelling | Google | Experiments with AI threat modelling | Google Cloud blog | Oct 2025 | Self-reported |
| 6. Security and threat modelling | Google DeepMind | AI agent writes security patches, people review | DeepMind blog | Oct 2025 | Self-reported |
| 6. Security and threat modelling | Box | Automatic STRIDE on design documents | Box blog | Mar 2026 | Self-reported |
| 6. Security and threat modelling | Amazon (AWS) | Threat modelling tool (preview) | AWS News blog | Jun 2026 | Vendor product |
| 7. Project setup and standards | Microsoft (.NET team) | Written build and test instructions for AI | Microsoft .NET blog | Mar 2026 | Self-reported |
| 7. Project setup and standards | Cloudflare | AGENTS.md in thousands of repositories | Cloudflare blog | Apr 2026 | Self-reported |
| 7. Project setup and standards | Stripe | Few global rules, fixed steps in code | Stripe blog | Feb 2026 | Self-reported |
| 8. Coding | Google | 75% of new code AI-generated, engineer-approved | Google blog | Apr 2026 | Self-reported |
| 8. Coding | Stripe | 1,300+ agent pull requests a week, isolated machines | Stripe blog, part 2 | Feb 2026 | Self-reported |
| 8. Coding | Microsoft | Study: about 24% more merged pull requests | arXiv 2607.01418 | Jul 2026 | Company paper |
| 9. Testing | Uber | AutoCover: about 11% of new tests | ICSE 2026 paper (PDF) | 2026 | Company paper |
| 9. Testing | Meta | AI tests made for each code change (JiTTests) | Meta engineering blog | Oct 2026 | Self-reported |
| 9. Testing | Shopify | Roast: AI steps mixed with fixed steps | Shopify engineering | Jun 2025 | Self-reported |
| 10. Code review | Microsoft | AI reviewer on over 90% of pull requests | Engineering@Microsoft | Jul 2025 | Self-reported |
| 10. Code review | Uber | uReview: few comments, high quality | Uber blog | Aug 2025 | Self-reported |
| 10. Code review | Meta | RADAR: automatic review for low-risk changes only | arXiv 2605.30208 | May 2026 | Company paper |
| 10. Code review | Cloudflare | Several AI reviewers and one coordinator | Cloudflare blog | Apr 2026 | Self-reported |
| 11. CI/CD and release | Meta | Diff Risk Score: AI predicts risky changes | Meta engineering blog | Aug 2025 | Self-reported |
| 11. CI/CD and release | Stripe | Button that starts an agent for unstable tests | Stripe blog, part 1 | Feb 2026 | Self-reported |
| 12. Infrastructure | Google | Dry run, risk check and least access for agents | Google SRE paper | No date shown | Self-reported |
| 12. Infrastructure | Stripe | Isolated machine for each agent | Stripe blog, part 1 | Feb 2026 | Self-reported |
| 13. Monitoring | Google | AI anomaly detection and alert grouping | Google Cloud blog | May 2026 | Self-reported |
| 13. Monitoring | Airbnb | Test alerts on past data (not AI) | InfoQ article | Mar 2026 | Interview or press |
| 14. Incident response | Meta | AI suggests the top 5 causes (42% in tests) | Meta engineering blog | Jun 2024 | Self-reported |
| 14. Incident response | Meta | DrP: investigation steps as code | Meta engineering blog | Dec 2025 | Self-reported |
| 14. Incident response | Microsoft | Azure SRE Agent on its own services | Microsoft blog | Mar 2026 | Self-reported |
| 14. Incident response | Google | Gemini CLI with a human confirm step | Google Cloud blog | Jan 2026 | Self-reported |
| 15. Fixing a bug | Microsoft (.NET team) | 878 agent pull requests, 535 merged | Microsoft .NET blog | Mar 2026 | Self-reported |
| 15. Fixing a bug | GitHub (Microsoft) | WRAP method for giving issues to an agent | GitHub blog | Dec 2025 | Vendor product |
| 16. Adding a feature | Shopify | River: agent works in public Slack channels | Shopify engineering | May 2026 | Self-reported |
| 16. Adding a feature | Airbnb | 60% AI-written code, shared knowledge graph | Latent Space interview | Oct 2026 | Interview or press |
| 17. Migrations | Datadog | Key-value store to PostgreSQL, old and new compared | Datadog engineering | Jun 2026 | Self-reported |
| 17. Migrations | Temporal | Billing data store moved, honest results | Temporal blog | Sep 2026 | Self-reported |
| 17. Migrations | Google | Joda time to java.time, mapped then changed | arXiv 2501.06972 | Jan 2025 | Company paper |
| 17. Migrations | Airbnb | 3,500 test files in 6 weeks | Airbnb tech blog | 2025 | Self-reported |
| 17. Migrations | Amazon | Java 8/11 to 17 upgrade with an AI agent | AWS DevOps blog | Aug 2024 | Self-reported |
| 17. Migrations | Google | 32-bit to 64-bit IDs, about 50% less time (estimate) | arXiv 2501.06972 | Jan 2025 | Company paper |
| 18. Documentation and maintenance | Meta | 59 short guides made by AI, checked again often | Meta engineering blog | Apr 2026 | Self-reported |
| 18. Documentation and maintenance | GitHub (Microsoft) | Technical debt tasks given to an agent | GitHub blog | Jun 2025 | Self-reported |
| 18. Documentation and maintenance | Temporal | Cleanup notes that an agent can find later | Temporal blog | Sep 2026 | Self-reported |
