## What companies do with AI in each step

### Step 1 Problem and requirements

- **Amazon (AWS).** Published a method called AI-DLC. AI turns a business goal into requirements, stories and units of work, and asks questions. The whole team checks them together (“Mob Elaboration”). This is a method AWS publishes for its customers. The post does not prove that every Amazon team works this way. [AWS DevOps blog](https://aws.amazon.com/blogs/devops/ai-driven-development-life-cycle), Jul 2025 Vendor product
- **Uber.** Built an AI reviewer that reads a product requirements document (PRD) before people do. It pulls in linked documents and old experiments, then says what is missing and what to fix first. Uber says dozens of product managers have used it. It does not make the final approval decision. [Uber blog](https://www.uber.com/us/en/blog/first-pass-prd/), May 2026 Self-reported

### Step 2 Use cases

- **Thoughtworks.** This consultancy tested AI-made test cases from user stories. On average the tests covered 98.67% of acceptance criteria and saved about 80% of the time. But about 27% of the cases were unclear, and it says human review is still needed. This is its own small experiment. [Thoughtworks blog](https://www.thoughtworks.com/en-us/insights/blog/generative-ai/AI-generated-test-cases-from-user-stories-an-experimental-research-study), Jul 2025 Self-reported
- **Amazon (AWS).** The same AI-DLC method creates user stories in its first phase, and the team checks them together. [AWS DevOps blog](https://aws.amazon.com/blogs/devops/ai-driven-development-life-cycle), Jul 2025 Vendor product

### Step 3 Data modelling

- **Amazon (AWS).** Released a DynamoDB data modelling tool for AI assistants. It first collects access patterns (how the app reads and writes), then writes a requirements file and a data model file. [AWS Database blog](https://aws.amazon.com/blogs/database/introducing-the-amazon-dynamodb-data-modeling-mcp-tool), Jul 2025 Vendor product
- **Amazon (AWS).** Later added a validation tool. It tests the generated model on a local DynamoDB and repeats until every access pattern works. The idea to copy: do not trust the design, run it. [AWS Database blog](https://aws.amazon.com/blogs/database/accelerating-data-modeling-accuracy-with-the-amazon-dynamodb-data-model-validation-tool), Nov 2025 Vendor product

### Step 4 Design document and review

- **Cloudflare.** Keeps its engineering rules in one place, called the Codex. A “spec reviewer” agent has checked close to 600 technical designs against these rules before coding started. [Cloudflare blog](https://blog.cloudflare.com/engineering-standards-enforcement/), Aug 2026 Self-reported
- **Amazon (AWS).** In AI-DLC, AI proposes the architecture and the team answers its technical questions live (“Mob Construction”). [AWS DevOps blog](https://aws.amazon.com/blogs/devops/ai-driven-development-life-cycle), Jul 2025 Vendor product

### Step 5 User interface (UI)

- **Uber.** Built uSpec. An AI agent reads a component in Figma and writes its specification, including screen reader rules. Uber says a screen reader spec for three platforms takes under 2 minutes. [Uber blog](https://www.uber.com/us/en/blog/automate-design-specs/), Mar 2026 Self-reported
- **Airbnb.** The CTO says product, design and engineering now move directly to working prototypes, instead of passing documents from team to team. [Latent Space interview](https://latent.space/p/airbnb/), Oct 2026 Interview or press
- **GitHub (Microsoft).** Uses Copilot to sort accessibility feedback by problem type and severity. People check the result. GitHub reports that average time to resolve fell from 118 to 45 days. [GitHub blog](https://github.blog/ai-and-ml/github-copilot/continuous-ai-for-accessibility-how-github-transforms-feedback-into-inclusion/), Mar 2026 Self-reported

### Step 6 Security and threat modelling

- **Google.** Says it is testing Gemini to describe systems, read architecture diagrams and list threats. Google calls this an experiment and keeps humans in the loop. [Google Cloud blog](https://cloud.google.com/transform/how-google-does-it-threat-modeling-from-basics-to-ai), Oct 2025 Self-reported
- **Google DeepMind.** Built CodeMender, an agent that fixes security bugs. In its first six months it sent 72 fixes to open source projects. Human researchers reviewed all patches at that time. [DeepMind blog](https://deepmind.google/blog/introducing-codemender-an-ai-agent-for-code-security/), Oct 2025 Self-reported
- **Box.** Built an agent that runs a STRIDE threat model on design documents. Box says work that took days now takes minutes, and experts keep the hard, unusual problems. [Box blog](https://blog.box.com/big-cybersecurity-bet-4-scaling-security-architecture-ai-first-world), Mar 2026 Self-reported
- **Amazon (AWS).** AWS Security Agent offers design review and threat modelling. Both were still in preview in the June 2026 post. [AWS News blog](https://aws.amazon.com/blogs/aws/aws-security-agent-adds-threat-modeling-kiro-power-and-claude-code-plugin-and-more/), Jun 2026 Vendor product

### Step 7 Project setup and standards

- **Microsoft (.NET team).** In the dotnet/runtime project, pull requests made before the first setup changes had a 38.1% success rate. The team then wrote an instruction file: how to build, what to run, what to expect. The rate rose over time. The team also learned to choose better tasks, and the tool improved, so the file is not the only reason. [Microsoft .NET blog](https://devblogs.microsoft.com/dotnet/ten-months-with-cca-in-dotnet-runtime/), Mar 2026 Self-reported
- **Cloudflare.** Creates short `AGENTS.md` files for thousands of repositories. AI writes a draft and the owner team reviews it. Cloudflare warns that an old, wrong file can be worse than no file. [Cloudflare blog](https://blog.cloudflare.com/internal-ai-engineering-stack/), Apr 2026 Self-reported
- **Stripe.** Uses general rules carefully, because too many rules fill the AI's memory before work starts. Fixed steps, such as linting, run as normal code and not as an AI choice. [Stripe blog](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2), Feb 2026 Self-reported

### Step 8 Coding

- **Google.** CEO Sundar Pichai says 75% of new code is AI-generated and approved by engineers. The number says how much code, not how good it is. [Google blog](https://blog.google/innovation-and-ai/infrastructure-and-cloud/google-cloud/cloud-next-2026-sundar-pichai/), Apr 2026 Self-reported
- **Stripe.** Its agents, called Minions, make over 1,300 merged pull requests each week with no human-written code. People review them. Each agent works in a separate machine with no access to production or the internet. [Stripe blog, part 2](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2), Feb 2026 Self-reported
- **Microsoft.** A study of tens of thousands of its engineers found that people who started to use command-line agents merged about 24% more pull requests than expected without the tools. The authors say a merged pull request is not the same as value. [arXiv 2607.01418](https://arxiv.org/abs/2607.01418), Jul 2026 Company paper

### Step 9 Testing

- **Uber.** AutoCover uses several agents to prepare, write, run, check and repair tests. A paper says it makes about 11% of all new tests that are reviewed and added to Uber's code. It checks if coverage really grew and tries to catch unstable tests. [ICSE 2026 paper (PDF)](https://homes.cs.washington.edu/~rjust/publ/auto_cover_icse_2026.pdf), 2026 Company paper
- **Meta.** AI writes a special test for each new code change, to find a bug before it is merged. Engineers only confirm if the changed behaviour was wanted. Meta says 60% of the findings that engineers looked at were real, and that the tests helped catch 74 serious privacy bugs in the first half of 2026. [Meta engineering blog](https://engineering.fb.com/2026/10/29/security/catching-bugs-before-they-land-jittestings-human-on-the-loop-approach-at-full-scale/), Oct 2026 Self-reported
- **Shopify.** Made Roast, an open-source tool that mixes AI steps with normal code steps. It started as a tool to find weak tests and improve them. [Shopify engineering](https://shopify.engineering/introducing-roast), Jun 2025 Self-reported

### Step 10 Code review

- **Microsoft.** Its AI reviewer supports over 90% of pull requests in the company, more than 600,000 a month. In early studies, 5,000 repositories saw 10–20% faster completion (median). The author must accept each suggestion. [Engineering@Microsoft](https://devblogs.microsoft.com/engineering-at-microsoft/enhancing-code-quality-at-scale-with-ai-powered-code-reviews/), Jul 2025 Self-reported
- **Uber.** uReview checks over 90% of code changes. It removes weak comments before people see them. Uber says engineers mark 75% of comments as useful. Main lesson: fewer, better comments. [Uber blog](https://www.uber.com/us/en/blog/ureview/), Aug 2025 Self-reported
- **Meta.** RADAR scores the risk of each change. Low-risk changes can be approved automatically, and higher-risk ones go to people. The paper says these changes are reverted one third as often as others. This is not a fair one-to-one comparison, because RADAR takes the easier changes. [arXiv 2605.30208](https://arxiv.org/html/2605.30208), May 2026 Company paper
- **Cloudflare.** Several AI reviewers (security, performance, documentation and more) work together, and one coordinator writes one comment. In 30 days it reviewed 48,095 merge requests, at $1.19 per review on average. People can skip it in an emergency by writing “break glass”. [Cloudflare blog](https://blog.cloudflare.com/ai-code-review), Apr 2026 Self-reported

### Step 11 CI/CD and release

- **Meta.** Diff Risk Score is an AI model that predicts if a code change may cause an incident. It let Meta merge 10,000+ changes during a sensitive 2024 event with little effect on production, instead of a full freeze. [Meta engineering blog](https://engineering.fb.com/2025/08/06/developer-tools/diff-risk-score-drs-ai-risk-aware-software-development-meta/), Aug 2025 Self-reported
- **Stripe.** When CI finds an unstable test, it makes a ticket with a button that starts an agent to fix it. [Stripe blog, part 1](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents), Feb 2026 Self-reported

### Step 12 Infrastructure

- **Google.** Its SRE team describes strict rules for agents in production: no permanent wide access, a dry run before each action, a risk check, and a person's approval when risk is high. A control system called Actus does these checks. [Google SRE paper](https://sre.google/resources/practices-and-processes/ai-engineering-reliable-operations/), No date shown Self-reported
- **Stripe.** Gives each agent a separate development machine with no access to production or the internet. So a mistake stays small. [Stripe blog, part 1](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents), Feb 2026 Self-reported

### Step 13 Monitoring

- **Google.** Its SRE team adds AI anomaly detection to normal alerts. Agents group alerts and add context. Some AI handlers can fix certain problems. [Google Cloud blog](https://cloud.google.com/blog/products/devops-sre/how-google-sre-is-using-agentic-ai-to-improve-operations), May 2026 Self-reported
- **Airbnb.** Lets engineers test an alert on old, real data before they use it. This cut alert development from weeks to minutes. This is good tooling and not an AI feature, but it is the right way to test AI-written alerts. [InfoQ article](https://www.infoq.com/news/2026/03/airbnb-monitoring-alerts), Mar 2026 Interview or press

### Step 14 Incident response

- **Meta.** A 2024 system suggested five possible bad code changes. In tests on past cases, the real cause was in the top five 42% of the time. Meta warns that it can also mislead engineers. [Meta engineering blog](https://engineering.fb.com/2024/06/24/data-infrastructure/leveraging-ai-for-efficient-incident-response/), Jun 2024 Self-reported
- **Meta.** DrP runs investigation steps written as code, 50,000 times a day for over 300 teams. Meta reports 20–80% shorter repair time. DrP is mainly automation today, and Meta plans to add more AI. [Meta engineering blog](https://engineering.fb.com/2025/12/19/data-infrastructure/drp-metas-root-cause-analysis-platform-at-scale/), Dec 2025 Self-reported
- **Microsoft.** Says it uses Azure SRE Agent in its own services: 1,300+ agents, 35,000+ incidents mitigated and 20,000+ hours saved. Teams choose how much the agent can do alone. Microsoft sells this product. [Microsoft blog](https://techcommunity.microsoft.com/blog/appsonazureblog/announcing-general-availability-for-the-azure-sre-agent/4500682), Mar 2026 Self-reported
- **Google.** Shows how SREs can use Gemini CLI from alert to postmortem. A person must confirm before production changes. The article uses an example incident. [Google Cloud blog](https://cloud.google.com/blog/topics/developers-practitioners/how-google-sres-use-gemini-cli-to-solve-real-world-outages), Jan 2026 Self-reported

### Step 15 Fixing a bug

- **Microsoft (.NET team).** In ten months, 535 of 878 agent pull requests in dotnet/runtime were merged, and 0.6% of these were later reverted (0.8% for others). The team chose suitable tasks for AI, so the groups are different. AI was weak when a problem needed architecture judgement. [Microsoft .NET blog](https://devblogs.microsoft.com/dotnet/ten-months-with-cca-in-dotnet-runtime/), Mar 2026 Self-reported
- **GitHub (Microsoft).** Advises its WRAP method: write clear issues, refine your instructions, keep tasks small, and work as a pair with the agent. Write the issue as if the reader is new to the code. [GitHub blog](https://github.blog/ai-and-ml/github-copilot/wrap-up-your-backlog-with-github-copilot-coding-agent/), Dec 2025 Vendor product

### Step 16 Adding a feature

- **Shopify.** Its agent River works in public Slack channels. Anyone can ask it to read code, run tests or open a pull request, and others learn by watching. It co-wrote one in eight merged pull requests. [Shopify engineering](https://shopify.engineering/under-the-river), May 2026 Self-reported
- **Airbnb.** The CTO says 60% of its code is AI-written, and that it shipped nearly 80% more features and improvements than a year before. He also describes a shared “context graph” of company knowledge that helps new teams reuse earlier work. [Latent Space interview](https://latent.space/p/airbnb/), Oct 2026 Interview or press

### Step 18 Documentation and maintenance

- **Meta.** Used 50+ specialised AI agents to read a pipeline of 4,100+ files and write 59 short guides about hidden rules. In early tests on six tasks, agents used about 40% fewer tool calls. The files are checked again every few weeks. [Meta engineering blog](https://engineering.fb.com/2026/04/06/developer-tools/how-meta-used-ai-to-map-tribal-knowledge-in-large-scale-data-pipelines/), Apr 2026 Self-reported
- **GitHub (Microsoft).** Its billing team gives small technical debt tasks to Copilot, then reviews the pull requests. The team says work moved from weeks of split attention to minutes of writing and hours of review. [GitHub blog](https://github.blog/ai-and-ml/github-copilot/how-the-github-billing-team-uses-the-coding-agent-in-github-copilot-to-continuously-burn-down-technical-debt/), Jun 2025 Self-reported
- **Temporal.** Writes a cleanup note in the code on the day temporary code is added. Later an agent finds all the notes and removes the code. The team also says one of its AI instruction files is now wrong, because nothing checks plain text. [Temporal blog](https://temporal.io/blog/using-coding-agents-on-a-migration-three-practices-that-mattered), Sep 2026 Self-reported
