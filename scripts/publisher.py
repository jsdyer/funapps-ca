"""Publisher pages and optional AdSense verification for production builds."""
from dataclasses import dataclass
import os
import re


@dataclass(frozen=True)
class Adsense:
    publisher: str = ""
    article_slot: str = ""


def settings():
    if os.environ.get("CONTEXT", "production") != "production":
        return Adsense()

    publisher_input = os.environ.get("ADSENSE_PUBLISHER_ID", "").strip()
    publisher = publisher_input.removeprefix("ca-")
    slot = os.environ.get("ADSENSE_ARTICLE_SLOT", "").strip()
    cmp = os.environ.get("ADSENSE_CMP", "").strip()
    if publisher_input and (not re.fullmatch(r"pub-[0-9]{16}", publisher) or publisher == "pub-" + "0" * 16):
        raise ValueError("ADSENSE_PUBLISHER_ID must be the site's assigned pub- ID")
    if slot or cmp:
        if not publisher or not re.fullmatch(r"[0-9]{10}", slot) or slot == "0" * 10 or cmp != "google-privacy-messaging":
            raise ValueError("Editorial ads require a publisher ID, assigned 10-digit ADSENSE_ARTICLE_SLOT and ADSENSE_CMP=google-privacy-messaging")
    return Adsense(publisher, slot)


def verification(config):
    if not config.publisher:
        return ""
    return f'<meta name="google-adsense-account" content="ca-{config.publisher}">'


def article_placement(config):
    if not config.article_slot:
        return ""
    # Google's AdSense script loads the consent message published in the account.
    # Defer creation of the manual unit until the consent callback confirms a choice.
    return f'''<aside id="editorial-ad" hidden aria-label="Advertisement"><p>Advertisement</p>
<template><ins class="adsbygoogle" style="display:block" data-ad-client="ca-{config.publisher}" data-ad-slot="{config.article_slot}" data-ad-format="auto" data-full-width-responsive="true"></ins></template></aside>
<button type="button" id="change-ad-consent" hidden>Privacy and cookie settings</button>
<script src="/editorial-ad.js" defer></script>
<script async crossorigin="anonymous" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-{config.publisher}"></script>'''


def privacy_body(template, analytics, config):
    statistics = ("FunApps uses Umami to count page views, game links, view choices including Studio art styles, Donair Drop shift starts and finishes by mode, use of game controls, share actions, "
                  "saved activities and visits to deals. We count an additional interaction if you use the game "
                  "controls again after at least 30 seconds with the page visible. These events include game or item "
                  "names. We leave out typed text, scores, recipients and URL queries. Umami receives technical details "
                  "such as the page path, referring site, screen size and language. We respect Do Not Track and "
                  "Global Privacy Control. <a href=\"#statistics-choice\">Change your choice on this device</a>." if analytics else
                  "FunApps is not currently collecting usage statistics through Umami.")
    if analytics:
        template = template.replace("<!-- ANALYTICS_DISCLOSURE --></p>",
            '<!-- ANALYTICS_DISCLOSURE --></p><div id="statistics-choice"><button type="button" hidden '
            'class="button button-dark" id="toggle-stats">Exclude this browser</button>'
            '<p role="status" id="choice-status"></p></div><script defer src="/arcade/choice.js"></script>')
    if config.article_slot:
        advertising = ("The Avro Arrow article connects to Google to display privacy choices and may show an advertisement. "
                       "You can reopen the article’s privacy and cookie settings to review participating partners "
                       "and change your decision. ")
    else:
        advertising = ("The hub, game guides and articles currently run without Google advertising tags. "
                       "If FunApps introduces advertising, this is how Google AdSense works. ")
    advertising += ("Google and its advertising partners may use cookies to select and measure ads, including "
                    "personalized ads based on prior visits to this and other websites. "
                    '<a href="https://myadcenter.google.com/">Manage personalized Google ads</a> or '
                    '<a href="https://optout.aboutads.info/">manage choices for other participating providers</a>. '
                    '<a href="https://policies.google.com/technologies/partner-sites">How Google uses data on partner sites</a>.')
    return template.replace("<!-- ANALYTICS_DISCLOSURE -->", statistics).replace("<!-- ADVERTISING_DISCLOSURE -->", advertising)
