"""Synthetic renderer and published-article preservation regressions."""
import hashlib
from html.parser import HTMLParser
from html import unescape
import json
from pathlib import Path
import re
import unittest
from dataclasses import replace
from pthhs_articles import Article, ROOT, approved_articles, render_article, render_article_card, render_body, PUBLISHER

BASE = Article('synthetic-fixture', 'Synthetic title', 'Synthetic SEO title', 'Synthetic description',
               '2026-10-27', '2026-10-27', 'Synthetic paragraph.\n\n## Synthetic section\n\nMore text.')


class Text(HTMLParser):
    def __init__(self):
        super().__init__(); self.parts = []
    def handle_data(self, data):
        self.parts.append(data)
    def normalized(self):
        return ' '.join(''.join(self.parts).split())


def plaintext(value):
    parser = Text(); parser.feed(value); return parser.normalized()


class ArticleTests(unittest.TestCase):
    def test_accessible_shell_and_company_attribution(self):
        page = render_article(BASE)
        self.assertEqual(page.count('<h1>'), 1)
        for expected in ('href="#main-content"', 'aria-label="Breadcrumb"', PUBLISHER,
                         'datetime="2026-10-27"', 'Published by Robert, CTO of Primetime Home Health Services',
                         'href="https://pthhs.net/articles/synthetic-fixture"', 'href="/home-care-blog"'):
            self.assertIn(expected, page)
        self.assertNotIn('reviewedBy', page)
        self.assertNotIn('Person', page)
        self.assertNotIn('Prepared with AI drafting assistance.', page)
        self.assertNotIn('RidePrimetime', page)

    def test_card_has_descriptive_link_and_same_route(self):
        self.assertIn('href="/articles/synthetic-fixture">Synthetic title</a>', render_article_card(BASE))

    def test_escape_and_semantic_markdown(self):
        page = render_body('<script>not executable</script>\n\n## A & B\n\n- **First**\n- [Second](https://example.org/)')
        self.assertIn('&lt;script&gt;not executable&lt;/script&gt;', page)
        self.assertIn('<h2>A &amp; B</h2>', page)
        self.assertIn('<ul><li><strong>First</strong></li>', page)
        self.assertIn('<a href="https://example.org/">Second</a>', page)

    def test_reject_invalid_metadata_and_incomplete_content(self):
        for changes in ({'slug': '../escape'}, {'slug': 'a/b'}, {'title': '</script>'},
                        {'description': ''}, {'published': '20261027'}, {'modified': '2026-10-26'},
                        {'research_checked': '2026-10-28'}, {'body': ''},
                        {'body': '[Bad](javascript:alert)'}, {'body': '[Bad](https://user:password@example.org)'},
                        {'body': '# Second H1'}, {'body': '- item\nnot a list item'}):
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                render_article(replace(BASE, **changes))

    def test_registry_index_lists_all_published_entries_excluding_drafts(self):
        import tempfile
        from pthhs_articles import render_article_index
        with tempfile.TemporaryDirectory(dir=ROOT, prefix="article-test-") as temp:
            root = Path(temp)
            records = []
            for slug in ('first-fixture', 'second-fixture'):
                record = {'slug': slug, 'title': slug, 'seo_title': slug, 'description': 'Synthetic only',
                          'published': '2026-10-27', 'research_checked': '2026-10-27', 'status': 'published'}
                records.append(record)
                (root / (slug + '.md')).write_text('# ' + slug + '\n\nSynthetic body.', encoding='utf-8')
            # Deliberately no draft/quarantined body files: these must never be loaded.
            records.extend([{'slug': 'draft-fixture', 'status': 'draft'}, {'slug': 'legacy-fixture', 'status': 'quarantined'}])
            (root / 'manifest.json').write_text(json.dumps(records), encoding='utf-8')
            articles = approved_articles(root)
            self.assertEqual(len(articles), 2)
            index = render_article_index(articles)
            for slug in ('first-fixture', 'second-fixture'):
                self.assertEqual(index.count('href="/articles/' + slug + '"'), 1)
            self.assertNotIn('draft-fixture', index)
            self.assertNotIn('legacy-fixture', index)
            self.assertIn('No articles are currently published.', render_article_index(()))
            records.append({'slug': 'unclear', 'status': 'unknown'})
            (root / 'manifest.json').write_text(json.dumps(records), encoding='utf-8')
            with self.assertRaises(ValueError):
                approved_articles(root)

    def test_navigation_is_idempotent_and_preserves_other_content(self):
        from sync_article_navigation import sync_navigation, NAV
        from pthhs_shell import header_markup
        old = header_markup('Resources').replace('<a href="/articles">Articles</a>', '') + '<main>Unchanged</main>'
        new = sync_navigation(old)
        self.assertEqual(new.count('href="/articles"'), 1)
        self.assertEqual(NAV.sub('', old), NAV.sub('', new))
        self.assertEqual(sync_navigation(new), new)
        article = sync_navigation(new, True)
        self.assertIn('href="/articles" aria-current="page"', article)
        self.assertNotIn('href="/home-care-resources" aria-current="page"', article)
        self.assertIn('href="/home-care-services"', article)
        self.assertIn('href="/home-care-resources"', article)
        # Existing mobile controller operates on this same nav, not a separate link list.
        mobile = (ROOT / 'public/assets/site-enhancements.js').read_text(encoding='utf-8')
        self.assertIn("navWrap.querySelector(':scope > .site-nav')", mobile)

    def test_unregistered_generated_article_requires_explicit_review(self):
        import tempfile
        from build_articles import validate_article_outputs
        with tempfile.TemporaryDirectory(dir=ROOT, prefix="article-test-") as temp:
            directory = Path(temp)
            validate_article_outputs(directory, (BASE,))
            (directory / 'synthetic-fixture.html').write_text('synthetic', encoding='utf-8')
            validate_article_outputs(directory, (BASE,))
            (directory / 'old-draft.html').write_text('synthetic', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Unregistered article outputs'):
                validate_article_outputs(directory, (BASE,))
            self.assertTrue((directory / 'old-draft.html').exists())

    def test_generated_index_navigation_and_canonical(self):
        page = (ROOT / 'public/articles.html').read_text(encoding='utf-8')
        self.assertEqual(re.findall(r'property="og:type" content="([^"]+)"', page), ['website'])
        self.assertEqual(page.count('<h1>'), 1)
        self.assertIn('href="https://pthhs.net/articles"', page)
        self.assertIn('href="/home-care-blog"', page)
        self.assertIn('href="/articles" aria-current="page"', page)
        for article in approved_articles():
            self.assertEqual(page.count('href="' + article.path + '"'), 1)
            article_page = (ROOT / 'public' / (article.path.lstrip('/') + '.html')).read_text(encoding='utf-8')
            self.assertEqual(re.findall(r'property="og:type" content="([^"]+)"', article_page), ['article'])

    def test_priority_location_landing_pages_are_not_articles(self):
        for slug in ('houston', 'southwest-houston', 'alief', 'sugar-land'):
            with self.subTest(location=slug):
                page = (ROOT / 'public/locations' / (slug + '.html')).read_text(encoding='utf-8')
                self.assertEqual(re.findall(r'property="og:type" content="([^"]+)"', page), ['website'])

    def test_only_exact_approved_internal_citations_are_exempt(self):
        from pthhs_articles import is_approved_internal_citation
        article = next(a for a in approved_articles() if a.slug == "why-healthcare-ai-should-learn-from-mistakes")
        href = 'https://pthhs.net/home-care-services/personal-care'
        self.assertTrue(is_approved_internal_citation(article.path, href))
        for route, target in [('/home-care-blog', href), (article.path, href + '.html'),
                              (article.path, href + '?x=1'), (article.path, href.replace('https:', 'http:')),
                              (article.path, href.replace('pthhs.net', 'www.pthhs.net')),
                              (article.path, 'https://pthhs.net/other')]:
            self.assertFalse(is_approved_internal_citation(route, target))

    def test_update_date_only_when_explicit(self):
        self.assertNotIn('Updated <time', render_article(BASE))
        self.assertNotIn('dateModified', BASE.schema())
        self.assertIn('Updated <time datetime="2026-10-28">', render_article(replace(BASE, modified='2026-10-28')))

    def test_exact_approved_body_and_citations_survive_generation(self):
        article = next(a for a in approved_articles() if a.slug == "why-healthcare-ai-should-learn-from-mistakes")
        source = ROOT / 'content/articles' / (article.slug + '.md')
        self.assertEqual(hashlib.sha256(source.read_bytes()).hexdigest(), 'eb90423fa9b2b7e5ef777c0ddf596858a53bc8ef62cdaa10ed994efa1960a3c1')
        page = (ROOT / 'public' / (article.path.lstrip('/') + '.html')).read_text(encoding='utf-8')
        body = re.search(r'<div data-article-body>(.*?)</div>', page, re.S).group(1)
        self.assertEqual(page.count('Published by Robert, CTO of Primetime Home Health Services'), 1)
        self.assertNotIn('RidePrimetime', page)
        self.assertNotIn('Prepared with AI drafting assistance.', page)
        self.assertEqual(plaintext(body), plaintext(render_body(article.body)))
        for url in re.findall(r'\]\((https://[^)]+)\)', article.body):
            self.assertIn('href="' + url + '"', body)
        self.assertNotIn('not yet published', page)
        self.assertNotIn('clinical reviewer', page)
        self.assertEqual(page.count('<h1>'), 1)

    def test_schema_metadata_and_breadcrumb_match_visible_content(self):
        article = next(a for a in approved_articles() if a.slug == "why-healthcare-ai-should-learn-from-mistakes")
        page = (ROOT / 'public' / (article.path.lstrip('/') + '.html')).read_text(encoding='utf-8')
        graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S).group(1))['@graph']
        schema, = [x for x in graph if x['@type'] == 'Article']
        self.assertEqual(schema, article.schema())
        self.assertEqual(schema['author']['@type'], 'Organization')
        for forbidden in ['reviewedBy', 'review', 'aggregateRating', 'image']:
            self.assertNotIn(forbidden, schema)
        breadcrumb, = [x for x in graph if x['@type'] == 'BreadcrumbList']
        self.assertEqual([x['name'] for x in breadcrumb['itemListElement']], ['Home', 'Articles', article.title])
        self.assertIn('<title>' + article.seo_title + '</title>', page)
        self.assertIn('property="og:type" content="article"', page)
        self.assertIn('href="/articles" aria-current="page"', page)
        self.assertIn('<li><a href="/articles">Articles</a></li>', page)

    def test_alert_insert_and_safe_quote(self):
        article = next(a for a in approved_articles() if a.slug == 'why-healthcare-ai-should-learn-from-mistakes')
        self.assertEqual(article.published, '2026-10-27')
        self.assertEqual(article.modified, '2026-10-28')
        self.assertEqual(article.research_checked, '2026-10-28')
        self.assertLess(article.body.index('## Make the message usable'), article.body.index('## Make “learning'))
        self.assertIn('https://www.w3.org/WAI/tutorials/forms/notifications/', article.body)
        self.assertIn('https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html', article.body)
        self.assertEqual(render_body('> **Example** [Source](https://example.org)'), '<blockquote><p><strong>Example</strong> <a href="https://example.org">Source</a></p></blockquote>')
        self.assertLess(article.body.index('## A useful alert'), article.body.index('## Make “learning'))
        self.assertIn('hypothetical design example using invented information', article.body)
        self.assertNotIn('Editorial handoff', article.body)
        self.assertEqual(render_body('> <script>unsafe</script>'), '<blockquote><p>&lt;script&gt;unsafe&lt;/script&gt;</p></blockquote>')
        with self.assertRaises(ValueError):
            render_body('> first\nsecond')

    def test_family_checklist_release_contract(self):
        article = next(a for a in approved_articles() if a.slug == 'home-care-first-call-checklist-houston')
        page = (ROOT / 'public' / (article.path.lstrip('/') + '.html')).read_text(encoding='utf-8')
        body = re.search(r'<div data-article-body>(.*?)</div>', page, re.S).group(1)
        self.assertEqual(plaintext(body), plaintext(render_body(article.body)))
        self.assertEqual(page.count('<h1>'), 1)
        self.assertEqual(page.count('Published by Robert, CTO of Primetime Home Health Services'), 1)
        self.assertNotIn('Editorial handoff', page)
        self.assertNotIn('publication-ready draft', page)
        self.assertIn('<title>' + article.seo_title + '</title>', page)
        self.assertIn('rel="canonical" href="https://pthhs.net' + article.path + '"', page)
        graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S).group(1))['@graph']
        schema, = [x for x in graph if x['@type'] == 'Article']
        self.assertEqual(schema, article.schema())
        self.assertEqual(schema['publisher']['@type'], 'Organization')
        self.assertEqual(schema['datePublished'], '2026-10-28')
        for url in re.findall(r'\]\((https://[^)]+)\)', article.body):
            self.assertIn('href="' + url + '"', body)
        for filename in ['articles.html', 'home-care-blog.html']:
            index = (ROOT / 'public' / filename).read_text(encoding='utf-8')
            for published in approved_articles():
                self.assertEqual(index.count('href="' + published.path + '"'), 1)
        sitemap = (ROOT / 'public/sitemap.xml').read_text(encoding='utf-8')
        self.assertEqual(sitemap.count('<loc>https://pthhs.net' + article.path + '</loc>'), 1)

    def test_privacy_warning_exception_does_not_allow_diagnosis_claims(self):
        import ast
        source = (ROOT / 'scripts/generate_sensitive_term_register.py').read_text(encoding='utf-8')
        function = next(node for node in ast.parse(source).body if isinstance(node, ast.FunctionDef) and node.name == 'classify')
        namespace = {}
        exec(compile(ast.Module(body=[function], type_ignores=[]), '<classifier>', 'exec'), namespace)
        classify = namespace['classify']
        article = next(a for a in approved_articles() if a.slug == 'home-care-first-call-checklist-houston')
        warning = next(block for block in article.body.split('\n\n') if block.startswith('A question about services'))
        warning = warning.split(' [PTHHS:')[0]
        self.assertEqual(classify('diagnose', warning, False)[0], 'ALLOWED')
        self.assertEqual(classify('diagnose', warning.replace('not to send diagnoses', 'to send diagnoses'), False)[0], 'REVIEW_REQUIRED')
        self.assertEqual(classify('diagnose', 'We diagnose conditions.', False)[0], 'REVIEW_REQUIRED')

    def test_guide_and_sitemap_include_only_new_reviewed_article(self):
        article = next(a for a in approved_articles() if a.slug == "why-healthcare-ai-should-learn-from-mistakes")
        guide = (ROOT / 'public/home-care-blog.html').read_text(encoding='utf-8')
        self.assertEqual(guide.count('href="' + article.path + '"'), 1)
        self.assertIn('No imported article is currently retained', guide)
        self.assertIn('href="/home-care-resources" aria-current="page"', guide)
        sitemap = (ROOT / 'public/sitemap.xml').read_text()
        self.assertEqual(sitemap.count('https://pthhs.net' + article.path), 1)
        from batch_a_config import BLOG_SLUGS
        for slug in BLOG_SLUGS:
            self.assertNotIn('<loc>https://pthhs.net/' + slug + '</loc>', sitemap)


class HouseholdAndStyleTests(unittest.TestCase):
    def test_household_sheet_keeps_each_prompt_readable_and_scope_explicit(self):
        article = next(a for a in approved_articles() if a.slug == 'household-preferences-sheet-nonmedical-home-care')
        page = (ROOT / 'public' / (article.path.lstrip('/') + '.html')).read_text()
        body = re.search(r'<div data-article-body>(.*?)</div>', page, re.S).group(1)
        self.assertEqual(plaintext(body), plaintext(render_body(article.body)))
        self.assertIn('<h2>My Household Preferences</h2>', body)
        prompts = re.findall(r'<p><strong>(.*?)</strong>\s*_+</p>', body)
        self.assertEqual(len(prompts), 14)
        self.assertIn('Name I prefer:', prompts)
        self.assertIn('Discussed on:', prompts)
        for expected in ('optional family conversation aid', 'not an approved PTHHS procedure',
                         'Do not use it to revise agency records or instructions',
                         'do not send sensitive health information through ordinary email or social media'):
            self.assertIn(expected, plaintext(body))
        for forbidden in ('Release metadata', 'Unpublished draft', 'Canonical publication URL', '###'):
            self.assertNotIn(forbidden, page)
        for url in re.findall(r'\]\((https://[^)]+)\)', article.body):
            self.assertIn('href="' + url + '"', body)
        self.assertIn('href="https://pthhs.net/home-care-services"', body)

    def test_household_sheet_metadata_and_discovery(self):
        article = next(a for a in approved_articles() if a.slug == 'household-preferences-sheet-nonmedical-home-care')
        page = (ROOT / 'public' / (article.path.lstrip('/') + '.html')).read_text()
        graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S).group(1))['@graph']
        schema, = [x for x in graph if x['@type'] == 'Article']
        self.assertEqual(schema, article.schema())
        self.assertEqual(page.count('<h1>'), 1)
        self.assertEqual(page.count('Published by Robert, CTO of Primetime Home Health Services'), 1)
        self.assertIn('rel="canonical" href="https://pthhs.net' + article.path + '"', page)
        for name in ('articles.html', 'home-care-blog.html'):
            self.assertEqual((ROOT / 'public' / name).read_text().count('href="' + article.path + '"'), 1)
        self.assertEqual((ROOT / 'public/sitemap.xml').read_text().count('<loc>https://pthhs.net' + article.path + '</loc>'), 1)

    def test_article_only_styles_and_existing_focus_affordance(self):
        from pthhs_articles import render_article_index
        for page in (render_article(BASE), render_article_index((BASE,))):
            self.assertEqual(page.count('article-page'), 1)
            self.assertEqual(page.count('/assets/articles.css?'), 1)
            self.assertIn('/assets/articles.css?v=20261031">\n</head>', page)
        service = (ROOT / 'public/home-care-services.html').read_text()
        self.assertNotIn('/assets/articles.css', service)
        css = (ROOT / 'public/assets/articles.css').read_text()
        self.assertIn('max-width:72ch', css)
        self.assertIn('overflow-wrap:anywhere', css)
        self.assertIn('.article-page .grid>.card:focus-within{box-shadow:0 0 0 3px #1768b5,var(--shadow)}', css)
        self.assertIn('.article-page .page-hero h1{font-size:clamp(28px,7vw,36px)!important}', css.split('@media(max-width:600px)')[1])
        self.assertNotIn('display:none', css)

    def test_nonmedical_substring_does_not_exempt_medical_claims(self):
        import ast
        source = (ROOT / 'scripts/generate_sensitive_term_register.py').read_text()
        function = next(node for node in ast.parse(source).body if isinstance(node, ast.FunctionDef) and node.name == 'classify')
        namespace = {'re': re}
        exec(compile(ast.Module(body=[function], type_ignores=[]), '<classifier>', 'exec'), namespace)
        classify = namespace['classify']
        self.assertEqual(classify('medical', 'Nonmedical household preferences.', False)[0], 'ALLOWED')
        for claim in ('Medical household care.', 'Nonmedical support and medical treatment.',
                      'Nonmedicalized treatment.', 'Nonmedical nursing treatment.'):
            term = 'nursing' if 'nursing' in claim else 'medical'
            self.assertEqual(classify(term, claim, False)[0], 'REVIEW_REQUIRED')


class FamilyHandoffTests(unittest.TestCase):
    def test_compact_article_attribution_resolves_to_company_graph(self):
        for article in approved_articles():
            page = (ROOT / 'public' / (article.path.lstrip('/') + '.html')).read_text(encoding='utf-8')
            graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S).group(1))['@graph']
            organization = next(x for x in graph if x.get('@id') == 'https://pthhs.net/#organization')
            schema = next(x for x in graph if x['@type'] == 'Article')
            self.assertEqual(organization['name'], PUBLISHER)
            self.assertEqual(schema['publisher']['@id'], organization['@id'])
            if article.author:
                self.assertEqual(schema['author'], {'@type': 'Person', 'name': article.author})
                self.assertIn('Written by ' + article.author, page)
            else:
                self.assertEqual(schema['author']['@id'], organization['@id'])
            webpage = next(x for x in graph if x['@type'] == 'WebPage')
            self.assertEqual(webpage['description'], article.description)

    def test_reviewed_family_copy_and_discovery_exclude_private_handoff(self):
        article = next(a for a in approved_articles() if a.slug == 'helping-houston-relative-from-another-city')
        page = (ROOT / 'public' / (article.path.lstrip('/') + '.html')).read_text(encoding='utf-8')
        body = re.search(r'<div data-article-body>(.*?)</div>', page, re.S).group(1)
        self.assertEqual(plaintext(body), plaintext(render_body(article.body)))
        self.assertEqual(body.count('<h2>'), 6)
        self.assertIn('invented household example, not a PTHHS client story', plaintext(body))
        self.assertIn('inquiry does not reserve a caregiver or confirm a start date', plaintext(body))
        for private in ('Internal editorial handoff', 'PTHHS-DISTANCE-20261102', 'Suggested slug', 'Independent native agent review'):
            self.assertNotIn(private, page)
        self.assertEqual(page.count('Published by Robert, CTO of Primetime Home Health Services'), 1)
        self.assertNotIn('Robert, AI CTO', page)
        self.assertIn('https://www.nia.nih.gov/health/long-distance-caregiving/what-long-distance-caregiving', body)
        self.assertIn('https://www.pa.gov/agencies/aging/pa-carekit/caregiving-resources/communication-tips', body)
        self.assertIn('https://pthhs.net/home-care-contact-us', body)
        self.assertIn('datetime="2026-11-02"', page)
        for name in ('articles.html', 'home-care-blog.html', 'sitemap.xml'):
            self.assertIn(article.path, (ROOT / 'public' / name).read_text(encoding='utf-8'))


class DifferentCaregiverTests(unittest.TestCase):
    def setUp(self):
        self.article = next(a for a in approved_articles()
                            if a.slug == 'preparing-for-different-home-care-caregiver')
        self.page = (ROOT / 'public' / (self.article.path.lstrip('/') + '.html')).read_text(encoding='utf-8')

    def test_reviewed_body_boundaries_and_readable_lists(self):
        body = re.search(r'<div data-article-body>(.*?)</div>', self.page, re.S).group(1)
        self.assertEqual(plaintext(body), plaintext(render_body(self.article.body)))
        headings = re.findall(r'<h2>(.*?)</h2>', body)
        self.assertEqual(headings, [
            'Confirm the visit before preparing the handoff',
            'Read the arrangement back in plain words',
            'Let the person choose what matters most',
            'Keep household preferences separate from service instructions',
            'If two instructions do not match',
            'Make one short, dated note',
            'Leave room for feedback after the visit',
        ])
        lists = re.findall(r'<ul>(.*?)</ul>', body, re.S)
        self.assertEqual([items.count('<li>') for items in lists], [3, 5])
        for expected in (
            'optional family planning aid, not an agency procedure or a promise that a replacement caregiver will be available',
            'hypothetical call script, not a required agency process',
            'These examples are hypothetical',
            'Do not include medical details or other sensitive information in a general family message',
            'Leave sensitive records, passwords, identification numbers and door codes off this general household note',
            'Availability and individual arrangements must be confirmed with the office',
            'Editorial note: General, nonmedical information.',
        ):
            self.assertIn(expected, plaintext(body))
        for private in ('Editorial handoff', 'not for public rendering', 'Suggested title:',
                        'Proposed slug:', 'Primary sources re-read', 'November 4 substantive additions'):
            self.assertNotIn(private, self.page)
        self.assertNotIn('Published by Robert', self.article.body)
        self.assertEqual(self.page.count('<h1>'), 1)
        self.assertEqual(self.page.count('Published by Robert, CTO of Primetime Home Health Services'), 1)
        urls = re.findall(r'\]\((https://[^)]+)\)', self.article.body)
        self.assertEqual(set(urls), {
            'https://pthhs.net/home-care-services/personal-care',
            'https://acl.gov/programs/consumer-control/person-centered-planning',
            'https://pthhs.net/articles/household-preferences-sheet-nonmedical-home-care',
            'https://pthhs.net',
            'https://pthhs.net/home-care-contact-us',
        })
        for url in urls:
            self.assertIn('href="' + url + '"', body)

    def test_release_metadata_organization_graph_and_discovery(self):
        article, page = self.article, self.page
        self.assertEqual(article.published, '2026-11-05')
        self.assertEqual(article.research_checked, '2026-11-04')
        self.assertIsNone(article.modified)
        self.assertEqual(page.count('datetime="2026-11-04"'), 1)
        self.assertEqual(page.count('datetime="2026-11-05"'), 1)
        self.assertNotIn('Updated <time', page)
        self.assertIn('<title>' + article.seo_title + '</title>', page)
        self.assertIn('name="description" content="' + article.description + '"', page)
        self.assertEqual(page.count('rel="canonical" href="https://pthhs.net' + article.path + '"'), 1)
        self.assertEqual(re.findall(r'property="og:type" content="([^"]+)"', page), ['article'])
        graph = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S).group(1))['@graph']
        schema, = [item for item in graph if item['@type'] == 'Article']
        self.assertEqual(schema, article.schema())
        self.assertNotIn('dateModified', schema)
        organization = next(item for item in graph if item.get('@id') == 'https://pthhs.net/#organization')
        self.assertEqual(organization['@type'], 'Organization')
        self.assertEqual(organization['name'], PUBLISHER)
        for role in ('author', 'publisher'):
            self.assertEqual(schema[role], {'@type': 'Organization', '@id': organization['@id']})
        breadcrumb, = [item for item in graph if item['@type'] == 'BreadcrumbList']
        self.assertEqual([item['name'] for item in breadcrumb['itemListElement']], ['Home', 'Articles', article.title])
        for name in ('articles.html', 'home-care-blog.html'):
            self.assertEqual((ROOT / 'public' / name).read_text(encoding='utf-8').count('href="' + article.path + '"'), 1)
        sitemap = (ROOT / 'public/sitemap.xml').read_text(encoding='utf-8')
        self.assertEqual(sitemap.count('<loc>https://pthhs.net' + article.path + '</loc>'), 1)




class HolidayArticleTests(unittest.TestCase):
    def test_holiday_planning_preserves_request_privacy_and_temporary_scope(self):
        article = next(a for a in approved_articles() if a.slug == 'planning-holiday-week-home-care-schedule')
        page = (ROOT / 'public/articles' / (article.slug + '.html')).read_text(encoding='utf-8')
        text = plaintext(page)
        for expected in (
            'Keep the existing confirmed arrangement visible.',
            'Do not put medical details, account information, or home-access codes in a broadly shared calendar.',
            'The last date the temporary arrangement applies and what is expected afterward.',
            "the cousin's travel is delayed",
            'not PTHHS policy or holiday availability',
            'Reviewed for source accuracy and company scope.',
        ):
            self.assertIn(expected, text)
        self.assertEqual(page.count('Published by Robert, CTO of Primetime Home Health Services'), 1)
        self.assertNotIn('By Robert', article.body)
        self.assertNotIn('href="https://pthhs.net/contact"', page)
        self.assertIn('href="https://pthhs.net/home-care-contact-us"', page)
        self.assertEqual(article.published, '2026-11-05')
        self.assertEqual(article.research_checked, '2026-11-05')
        self.assertIsNone(article.modified)
        for name in ('articles.html', 'home-care-blog.html'):
            self.assertEqual((ROOT / 'public' / name).read_text(encoding='utf-8').count('href="' + article.path + '"'), 1)
        self.assertEqual((ROOT / 'public/sitemap.xml').read_text(encoding='utf-8').count('<loc>https://pthhs.net' + article.path + '</loc>'), 1)


class LaundryArticleTests(unittest.TestCase):
    def test_reviewed_source_bytes_and_publication_metadata(self):
        slug = 'helping-with-laundry-without-losing-track-of-clothes'
        source = ROOT / 'content/articles' / (slug + '.md')
        self.assertEqual(hashlib.sha256(source.read_bytes()).hexdigest(),
                         'b71c3b971954f6c0e07b26a132ddce0deff1a939725db48a7be2a58dae631fa2')
        article = next(a for a in approved_articles() if a.slug == slug)
        self.assertEqual(article.published, '2026-11-15')
        self.assertEqual(article.research_checked, '2026-11-15')
        self.assertIsNone(article.modified)
        page = (ROOT / 'public/articles' / (slug + '.html')).read_text(encoding='utf-8')
        self.assertIn('rel="canonical" href="https://pthhs.net' + article.path + '"', page)
        self.assertEqual(page.count('Published by Robert, CTO of Primetime Home Health Services'), 1)
        for name in ('articles.html', 'home-care-blog.html'):
            self.assertEqual((ROOT / 'public' / name).read_text(encoding='utf-8').count('href="' + article.path + '"'), 1)
        self.assertEqual((ROOT / 'public/sitemap.xml').read_text(encoding='utf-8').count('<loc>https://pthhs.net' + article.path + '</loc>'), 1)

    def test_nonmedical_scope_privacy_and_unfinished_handoff_survive_rendering(self):
        page = (ROOT / 'public/articles/helping-with-laundry-without-losing-track-of-clothes.html').read_text(encoding='utf-8')
        text = plaintext(page)
        for expected in (
            'An invitation to wash clothing is not an invitation to inspect private belongings.',
            'Consider this invented household example, not a PTHHS client story.',
            'Do not add tasks or time through a family note.',
            'whether anyone has actually agreed to do it.',
            'They are not an agency procedure, specialist laundering protocol, appliance-repair guide, eligibility determination or guarantee against damage.',
            'Reviewed for source accuracy and company scope.',
        ):
            self.assertIn(expected, text)


if __name__ == '__main__':
    unittest.main()
