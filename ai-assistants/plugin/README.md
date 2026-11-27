# BillyBot for flooring businesses

BillyBot is the AI office manager for flooring businesses. We’re building this connector so owners can run a job from the first enquiry to the final payment through the assistant they already use. Billy will use the business’s plans and prices to quote the work, organise materials and fitters, and track invoices and payments on one shared job record.

With the current connector, an eligible BillyBot owner can look up saved jobs, drawings and work bookings, ask Billy a question about approved records, and follow up on his answer. A review link opens the same saved exchange in Billy. With quote access, the connector can also prepare and revise a first quote using the business’s prices.

Add the plugin and sign in on `app.billybot.ai`. Check the business and email on Billy’s approval page. Drawing access is required. Select **Talk to Billy** for questions and follow-ups. Job briefings, work diary access, quote drafting and continued access are separate choices. Customer sends and accounting approvals take place in Billy. Review or disconnect an assistant in **Settings → Connected apps**.

Try “Ask Billy which rooms are on my lounge drawing”, then “Give me the link to that job.” For a saved fact, the assistant can call a read tool directly. For Billy’s interpretation, send the user's original question with `message_billy` and collect his saved answer with `get_billy_reply`. Keep the same request ID for retries and pass the latest answered turn ID as `reply_to` for follow-ups.

With **Read your work diary**, ask “Where are my fitters tomorrow?” Use `list_work_diary` for saved fitting, survey and prep visits, site addresses and assigned crew. With **Talk to Billy** as well, ask Billy to move a named confirmed future fitting to another date. Show the owner the returned review link. The owner approves in Billy. Read the same turn again and report the current `fitting_move.state`.

[Setup and permissions](https://billybot.ai/ai-assistants/) · [BillyBot terms](https://app.billybot.ai/terms) · [Privacy policy](https://app.billybot.ai/privacy)
