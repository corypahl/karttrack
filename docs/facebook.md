# Facebook feed

The Latest from the Track homepage section uses Meta's official Page Plugin iframe for https://www.facebook.com/profile.php?id=100063490541783. It uses the timeline tab, 540px height, and the measured container width (maximum 500px); it stacks on narrow devices. The footer and section link directly to Facebook. No SDK, API tokens, D1 migrations, or cron are needed.

The timeline is hosted by Meta, which controls the contents, appearance and update timing. Visitor privacy settings, ad blockers, country/age restrictions or Meta outages can prevent loading. The iframe is lazy-loaded; visitors' browsers contact Meta when the embed loads, which may involve cookies or tracking. Check any applicable consent/privacy requirements before production use. The direct link remains available when the iframe fails.

CI mocks the external frame; tests verify the URL, dimensions and fallback links, not actual Meta posts. Before launch, verify the public timeline while signed out or in an incognito window at the staging domain, on desktop and mobile. The actual page's live embed was not verified during implementation.
