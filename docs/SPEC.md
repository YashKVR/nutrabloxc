# The claims pilot

From the head of software development at Nutrabloxcr.

## How web app work today

Nutritionist signs-in using free google provider. They Connect or give access of a folder of their google drive. We use their google drive and create a excel that works as their data base, and upload all docs in that folderas give reference in our sheets databse which we created.

## The pilot

We want Nutrionist's to able able to create new client's and collect their data, reports, progress and keep their history.

- Create new client's
- Maintain and Update Client Information
- Track client's progress

Our goal is to be able to track client's data, reports etc so that Nutrionist's can client's data easily accessible.

## Stack

- Use Next.js
- Use Tailwind CSS
- Use Javascript

## Rules

- The check happens before submission. Policy Passer does not submit the papers.
- The decision follows the policy copy that was provided.
- A rejection must name the mistakes and explain why the claim would be rejected.
- An approval must say the papers are ready to submit.
- Known outcomes used to check Policy Passer's work stay out of the check. Policy Passer must never see them.

## Not for now

- No submission of the papers to an insurer.
- No rewriting or fixing the papers. The pilot reports the mistakes and the reason.
- One password, kept in the APP_PASSWORD environment variable, opens the screens. Nothing else is visible before that.
- No messages to the person who supplied the papers.
