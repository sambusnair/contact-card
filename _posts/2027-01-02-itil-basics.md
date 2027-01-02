---
title: "ITIL Basics: The printer is back. Why is the user still unhappy?"
permalink: /blog/itil-basics/
topic: technology
summary: Follow a stalled dispatch through incident, problem and change management. Try the priority exercise, check the SLA and take a five-question quiz.
cover: /blog/itil/dispatch.svg
cover_alt: A label printer feeding a parcel label beside a dispatch box and a clock.
published: true
lesson: itil
---

> “The printer is working now. We still missed the truck.”

Imagine reading that in a customer satisfaction survey. The ticket is green on the dashboard. The support engineer restored printing in 25 minutes against a 30-minute target. The user gave us **one star**.

In a service review, my first question would be, **“What time did the truck leave?”**

That question gets to the heart of ITIL. Let's follow a fictional morning shift at a warehouse and see what we could have done differently.

[Try the priority exercise](#priority-lab) · [Move the clock](#clock-lab) · [Take the quiz](#itil-quiz)

## 01 / What does ITIL help us do?

**IT service management (ITSM)** is the work of designing, delivering, supporting and improving IT services. **ITIL** is a framework of guidance that helps teams organise that work. You can use it whether your tickets live in ServiceNow, another platform or a small shared queue.

The printer is a **component**. The **service** lets the team print and verify shipping labels. The **outcome** the warehouse wants is a correctly labelled parcel leaving on the right truck. If another printer can achieve that outcome in time, we have an option while the engineer investigates.

There are two useful questions here. **Utility** asks whether the service does the job. Can it print a barcode the scanner recognises? **Warranty** asks whether people can rely on it under agreed conditions. Can it handle 200 labels during the morning rush?

## 02 / One printer, four different records

At 08:40 the service desk gets a call. Before assigning it to a queue, I’d ask which batches are waiting, who else is affected, when loading closes and whether another station can print the same labels.

| What the user or team says | What I would do |
| --- | --- |
| “It worked yesterday. Now every label is blank.” | Log an **incident**. Restore usable printing as quickly as possible. |
| “Our new packing station needs access to this printer.” | Raise a **service request**. Follow the agreed fulfilment and approval steps. |
| “This is the third time the queue has stalled after a restart.” | Open a **problem** record. Investigate the cause and connect the related incidents. |
| “We want to replace the driver across the warehouse.” | Use **change enablement** to assess risk, get the right authorisation and plan the rollout. |

These records can exist together. The desk can restore service and close the incident after validation while a problem investigation continues. A single severe failure can also warrant an investigation.

## 03 / How urgent is “urgent”?

**Impact** tells me how much of the business is affected. **Urgency** tells me how long we can wait before the consequences become serious. Priority guides the order and speed of the response. An organisation agrees its own priority rules and major incident criteria.

<section class="lab" id="priority-lab" markdown="0">
<p class="kicker">Exercise 01 · Service desk</p>
<h3>Which call would you escalate?</h3>
<div class="controls">
<label>Impact<select id="impact"><option value="0">One station</option><option value="1" selected>All dispatch lanes</option></select></label>
<label>Time pressure<select id="urgency"><option value="1">Loading closes soon</option><option value="0">Several hours left</option></select></label>
</div>
<label><input id="backup" type="checkbox"> A tested backup can handle all the work in time</label>
<div class="result" aria-live="polite"><strong id="priority"></strong><span id="action"></span></div>
<small>Illustrative three-level matrix. High impact and urgency give P1, one high factor gives P2 and neither gives P3. A working backup lowers urgency here.</small>
</section>

A lone user can still have enormous business impact. If the only person authorised to release a shipment cannot sign in, I’d assess the impact on dispatch, even if only one account is affected.

## 04 / What should the service desk say?

“Assigned to the relevant team” tells the warehouse very little. Here's an update I’d want a shift lead to receive.

> **08:45** · Both dispatch lanes are affected. Priya from workplace support is testing the spare printer at station B. Please hold the original jobs to avoid duplicate labels. I’ll call you by 08:50, even if the test is still running.

That message gives the shift lead a decision, an owner and a time to expect the next update. The service desk stays in touch while the technical team works. At 08:50, the desk calls back even if the only news is that the test failed.

## 05 / Can we meet the SLA and still miss the truck?

A **service level agreement (SLA)** records agreed service targets. An acknowledgement, a restoration and a permanent fix are three different events. Check which event your clock measures.

In this example the clock starts at 08:40, runs continuously and stops when staff confirm they can print and scan a valid label. The truck leaves at 09:00. Packing needs five minutes after printing resumes, so **08:55** is the last useful restoration time.

<section class="lab" id="clock-lab" markdown="0">
<p class="kicker">Exercise 02 · Service levels</p>
<h3>Move the restoration time</h3>
<label for="minutes">Minutes after 08:40 · <b id="elapsed">25</b></label>
<input type="range" id="minutes" min="0" max="45" value="25">
<div class="result" aria-live="polite"><strong id="restored"></strong><div id="sla"></div><div id="truck"></div></div>
<small>Try 15, 25 and 35 minutes. This example assumes the truck accepts parcels ready exactly at 09:00.</small>
</section>

The user and the SLA report can both be right. Before asking the vendor for a shorter target across every site, I’d look at how often this failure happens near dispatch and whether a tested backup could protect that window.

## 06 / What happens after the workaround?

Routing jobs to station B is a **workaround**. It gets parcels moving. It doesn’t explain why station A stopped. Document the steps, the checks for duplicate labels and how to return to normal printing.

For **problem management**, compare the incident times against restarts, driver versions and queue logs. Suppose a test station reproduces the failure only with one driver after a restart. We now have evidence for a proposed fix. Until then, “driver issue” is a hypothesis.

For **change enablement**, I’d ask the change owner to test the replacement on one station, verify a scan after restarting, name the person who can authorise deployment and agree when to roll back. If a barcode fails verification, stop the rollout and restore the previous driver. Check the next morning shift before expanding.

A well-understood, low-risk procedure may become a pre-authorised **standard change**. A **normal change** follows the appropriate assessment and authorisation route. An **emergency change** uses an expedited route for urgent work. Document what happened and review the result.

## 07 / What I’d bring to the monthly review

Imagine 100 valid responses on a five-point satisfaction survey. We have 78 ratings of 4 or 5, 12 ratings of 3 and 10 ratings of 1 or 2.

- **CSAT** is 78 ÷ 100 = **78%** satisfied.
- **DSAT** is 10 ÷ 100 = **10%** dissatisfied.
- **Neutral** is 12 ÷ 100 = **12%**.

Subtracting CSAT from 100 would give 22%. That would count all 12 neutral users as dissatisfied. If we compare only the 88 positive and negative responses, the split becomes **88.6% to 11.4%**. Always name the denominator.

Now suppose six of the ten unhappy users mention a missed callback. That's 60% of DSAT responses, or 6% of all valid responses. I’d read those six comments alongside the ticket notes. Did the analyst promise a time? Did the update reach the user? A comment gives us a lead. It takes evidence to identify the cause.

[Try the CSAT feedback analyser with sample data →](/resources/csat/#example)

## 08 / Turn the review into one improvement

For the next four weeks, I’d ask the shift lead to test the backup before the first dispatch and record whether each promised callback happened on time. Track missed shipments alongside restoration time. Compare results with the previous four weeks, including the number of incidents and survey responses.

Three ITIL guiding principles show up in that small experiment. **Focus on value** by measuring successful dispatch. **Start where you are** by checking the spare printer you already have. **Progress iteratively with feedback** by trying the change on one shift and listening to the people who use it.

When the next review comes around, I want to be able to answer the question we started with. Did the parcel make the truck?

### Further reading

[PeopleCert’s ITIL overview and FAQ](https://www.peoplecert.org/help-and-support/faq-itil) · [Incident management practice](https://www.peoplecert.org/browse-certifications/it-governance-and-service-management/ITIL-1/itil4-practices-incident-management-3684) · [How CSAT is calculated](https://www.qualtrics.com/en-au/articles/customer-experience/csat-vs-nps/)

{% include itil/quiz.html %}

<script defer src="/blog/itil/lesson.js"></script>
