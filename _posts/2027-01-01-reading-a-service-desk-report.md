---
title: How to Read a Service Desk Report
topic: technology
lesson: metrics
article_style: service-desk
permalink: /blog/service-desk-metrics/
summary: One Wi-Fi fault, two tickets and a perfect SLA score. Work out FCR, FTR, MTTR, CSAT and burn rate, then decide what to ask the vendor.
cover: /blog/metrics/two-tickets.svg
cover_alt: Two Wi-Fi tickets for the same user, both resolved within target, with a repeat call two days later.
published: true
---

On Monday, an analyst gets a laptop back on Wi-Fi in eight minutes. On Wednesday, the same person calls back. The second analyst opens a fresh ticket and gets them online in six minutes.

At Friday’s review, the vendor shows me two resolutions within target, an average resolution time of seven minutes and zero reopens. Every number checks out. Then I read the second ticket.

> “Could you please tell me what to do if this happens again tomorrow?”

That’s the ticket I’d put on screen. Let’s use it to build a report we can act on. All figures below are examples. Try changing them as you go.

<div class="lesson-links" aria-label="Lesson shortcuts" role="navigation" markdown="0">
<a href="#fcr">FCR</a> <a href="#ftr">FTR</a> <a href="#mttr">MTTR</a> <a href="#csat">CSAT</a> <a href="#burn">SLA burn rate</a> <a href="#backlog">Backlog</a> <a href="#review">Governance</a> <a href="#desk-quiz">Take the quiz →</a>
</div>

## What counts as one problem?

I keep both ticket IDs. They tell me how much work the desk handled. For repeat contacts I link them to one underlying issue, after checking the user, device, symptoms and notes. Two people on the same floor reporting a network outage still represent two people who needed help.

Before the first review, agree on four things with the vendor.

- **Scope.** Start with live calls and chats for incidents. Report requests, automated alerts and email separately. Log every exclusion and its volume.
- **Dates.** Group first contacts by when the issue came in. Group resolution times by when the ticket was finally resolved. Use the same time zone throughout.
- **Evidence.** Keep the interaction ID, ticket ID, assignment history, first and final resolution times, reopen history and links to repeat contacts. A tick in a “resolved on call” box is a starting point.
- **Follow-up.** In this example we allow seven full days after a fix for the same fault to return. Friday’s report is provisional. Compare completed weeks only after that window has passed.

## Did we solve it on the first contact?
{: #fcr}

For **First Contact Resolution (FCR)** on this desk, the analyst must resolve the issue during the initial call or chat, without a transfer, escalation or callback. We also check for a same-issue repeat within seven days. A thank-you message doesn’t cancel a success.

**Verified FCR = verified first-contact fixes ÷ eligible issues received × 100**

Take 200 distinct issues from a week old enough to review. Analysts marked 150 fixed during the first conversation. Ten of those users needed help again for the same fault. Our initial figure was 75%. The verified figure is (150 − 10) ÷ 200 × 100 = **70%**. An eligible issue still open counts as a miss.

Monday’s call loses its first-contact credit. Wednesday’s call is evidence of the repeat, even with a new ticket number. It doesn’t create a second opportunity to score the same issue.

<div class="lab" id="contact-lab" markdown="0"></div>

If your contract excludes work the desk cannot perform, publish both views. With 20 pre-agreed specialist-only cases among the 200, the same 140 fixes give a **net FCR of 77.8%** against 180 eligible issues. The team hasn’t fixed a single extra problem.

## Did we get it right the first time?
{: #ftr}

I ask the vendor to spell out **FTR** before we compare sites. Two perfectly sensible definitions can give different answers.

### First Time Resolution

If the agreement uses First Time Resolution for a fix during the first interaction, apply its exact FCR rules. In the example above that’s **140 ÷ 200 = 70%** with the repeat check. If a desk counts any fix by first-line support (L1), including a callback an hour later, I label that separately as **first-level resolution**. Its numerator is the issues L1 resolved without escalation.

### First Time Right

For a quality review, I use First Time Right to measure work that passed on the first attempt. The checklist here requires correct routing, complete diagnostics, a verified fix and no corrective work for seven days. An approved handover to a specialist can pass. Sending a blank ticket to the wrong team fails.

**FTR = (eligible cases reviewed − distinct cases needing correction) ÷ eligible cases reviewed × 100**

Suppose we review 100 completed cases. Eight came back for missing information and five needed the fix redone. Three appear in both lists. There are 8 + 5 − 3 = **10 distinct failures**. That leaves **90 ÷ 100 × 100 = 90% First Time Right**. Subtracting 13 would penalise the same cases twice.

<div class="lab" id="quality-lab" markdown="0"></div>

The two lists cover all failures in this sample. With more checks, mark each case pass or fail once across the whole checklist. Draw the sample across shifts, channels and categories. Keep targeted reviews of complaints separate so they don’t distort the overall estimate.

## How long did the user wait?
{: #mttr}

For **Mean Time to Resolve (MTTR)** I use elapsed minutes from opening to final resolution, including waits. If the same ticket reopens, take its last resolution time. For a separate restoration measure, stop the clock when the user can work again. Administrative closure might happen days later.

**MTTR = sum of resolution durations ÷ number of resolved incidents**

Our two Wi-Fi records give (8 + 6) ÷ 2 = **7 minutes per ticket**. The two days between calls tell us when the fault returned. We have no evidence the user was offline for 48 hours.

Now try five incidents from one priority band. Change the longest one from 180 to 30 minutes. Watch the average and the middle value.

<div class="lab" id="time-lab" markdown="0"></div>

At 6, 8, 10, 16 and 180 minutes, the mean is **44 minutes** and the median is **10**. I’d open the 180-minute ticket and look for the longest gap between updates. Was it waiting for access, an owner or a reply? For larger groups I also report the 90th percentile, the time by which at least 90% were resolved. Show the age of open work alongside these figures.

## Who answered the survey?
{: #csat}

**Customer Satisfaction (CSAT) = ratings of 4 or 5 ÷ valid responses × 100**

We sent 400 invitations to rate support on a five-point scale. We received 80 valid replies. Of those, 68 were positive, eight were neutral and four were negative. That gives **85% CSAT**, **5% dissatisfaction (DSAT)** and a **20% response rate**. DSAT counts ratings of 1 or 2. The neutral votes explain why CSAT and DSAT don’t add up to 100%.

<div class="lab" id="survey-lab" markdown="0"></div>

Try doubling the invitations while leaving the replies alone. The score stays at 85%, but the response rate halves. I’d check whether the invitation went out consistently, especially after escalations, and compare the mix of respondents with the users we supported.

Here’s another trap. One site has 9 positive replies out of 10. Another has 50 out of 100. Averaging their percentages gives 70%. Across users the answer is **59 ÷ 110 = 53.6%**. Always bring the counts to the review.

## How fast are we using up our SLA allowance?
{: #burn}

A service level agreement (SLA) might require 95% of incidents in one priority band to be resolved within four business hours. Agree on the support calendar, permitted pauses and which tickets count. Check the actual resolution clock. A quick acknowledgement satisfies a different measure.

**SLA attainment = tickets within target ÷ eligible tickets assessed × 100**

For an early warning, use the target as a service level objective. A 95% objective allows 5 misses per 100 tickets. That allowance is the error budget. Compare the share of tickets missing target in a recent window with the share allowed.

**Burn rate = observed miss percentage ÷ (100% − target percentage)**

This week 16 of 200 tickets missed target. Attainment is 92%. The miss rate is 8%, so the team is using the allowance at **8% ÷ 5% = 1.6×** the sustainable rate. At 1× we’re exactly on pace. Above 1×, sustained misses at that rate would put the target at risk.

<div class="lab" id="burn-lab" markdown="0"></div>

Suppose we expect 1,000 eligible tickets this month. That gives a projected allowance of 50 misses. If those 16 are the only misses so far, we’ve used **32% of the allowance** on 20% of expected volume. We can afford 34 more misses in the next 800 tickets. Recalculate when the volume forecast changes.

I’d compare the last day with the full week and check volumes. If both are high, look at tickets about to breach, assign owners and check the shift where the misses started. One miss out of two tickets deserves investigation, but it gives a poor forecast for a month.

## Are we clearing the backlog?
{: #backlog}

When someone asks for the burn rate of the queue, I use **tickets per working day**. Count new arrivals and reopened work as inflow. Count tickets leaving the open queue as outflow. Keep the team boundary fixed and reconcile transfers and cancellations separately.

**Net backlog reduction per day = (outflow − inflow) ÷ working days**

Start with 240 open tickets. In five days, 300 arrive and 340 leave. We finish with 200 open and reduce the queue by eight per day. At that pace we’d need another **25 working days** to clear the remaining 200, assuming demand and capacity hold steady.

<div class="lab" id="queue-lab" markdown="0"></div>

If the total falls while the number older than 14 days rises, ask the team to bring the oldest five tickets to the next call. Clearing quick requests can hide a queue of people waiting for specialist help.

## What should change after the review?
{: #review}

Here’s how I’d run the next service review with the vendor.

### Every day, recover the service

Review priority incidents, near breaches, unassigned tickets and new low ratings. For a dissatisfied user, check whether they can work, agree who will contact them through the approved channel and record the next update. Never ask them to change a rating.

### Every week, compare the evidence

Read a sample of passes and misses together. Independently score the same tickets, then discuss where the scores differ. Separate delays caused by routing, knowledge gaps, access restrictions and communication. Put an owner and a date against the most frequent avoidable cause.

For the Wi-Fi case I’d ask the analyst to compare the two fixes. If both notes say “reconnected”, we still don’t know why it dropped. The next step is to collect the device, location, time and error details on recurrence and ask the network owner to check the logs.

### Every month, verify the action

Take a Wi-Fi sample where 10 of 150 apparent first-contact fixes came back. That’s a **6.7% repeat rate** in that group. Agree on one action the vendor can take and one test for the next review.

> By Friday, the vendor lead will add a reconnect test to the Wi-Fi guide. Over the next four complete weeks, we’ll check whether repeats fall below 5% without an increase in unresolved cases.

At the quarterly review I’d show the baseline, actual counts, comparable volumes, open-ticket age and feedback. If repeats fell because fewer people could reach us, I’d reopen the action.

I’d end with a question for the person who called on Wednesday. **Has the connection dropped again?**

<noscript>Enable JavaScript for the six calculators and the quiz. The worked examples above use the same figures.</noscript>

<div class="lab" id="desk-quiz" markdown="0"></div>

### Further reading

[How I govern a vendor-run service desk]({% post_url 2027-01-01-how-i-govern-a-vendor-run-service-desk %}) · [HDI on defining FCR](https://www.thinkhdi.com/library/supportworld/2019/faq-what-is-definition-first-contact-resolution) · [ASQ on FCR and FTR](https://my.asq.org/discussion/ask-sqd-measuring-first-contact-resolution) · [First Time Right](https://leansixsigmagroep.nl/lean-agile-and-six-sigma/first-time-right/) · [The different MTTR clocks](https://www.atlassian.com/incident-management/kpis/common-metrics) · [Satisfaction surveys](https://www.qualtrics.com/articles/customer-experience/service-metrics/) · [Google’s guide to burn rates](https://sre.google/workbook/alerting-on-slos/)
