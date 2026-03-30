# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo.tests import tagged

from odoo.addons.http_routing.tests.common import MockRequest
from odoo.addons.website_blog.controllers.main import WebsiteBlog
from odoo.addons.website_blog.tests.common import TestWebsiteBlogCommon


@tagged("post_install", "-at_install")
class TestWebsiteBlogJsonLd(TestWebsiteBlogCommon):
    def test_blog_to_structured_data(self):
        website = self.env.ref("website.default_website")

        json_ld = self.test_blog._to_structured_data(website)
        markup_data = json_ld._render()

        self.assertEqual(markup_data["@type"], "Blog")
        self.assertEqual(markup_data["name"], self.test_blog.name)

    def test_blog_post_to_structured_data(self):
        website = self.env.ref("website.default_website")

        summary_json_ld = self.test_blog_post._to_structured_data_summary(website)
        full_json_ld = self.test_blog_post._to_structured_data(website)

        self.assertEqual(len(summary_json_ld), 1)
        self.assertEqual(len(full_json_ld), 1)
        self.assertEqual(summary_json_ld[0]._render()["@type"], "BlogPosting")
        self.assertEqual(full_json_ld[0]._render()["@type"], "BlogPosting")

    def test_blog_post_summary_vs_detail_fields(self):
        website = self.env.ref("website.default_website")
        self.test_blog_post.subtitle = "Post subtitle for detail schema"

        summary_markup = self.test_blog_post._to_structured_data_summary(website)[0]._render()
        detail_markup = self.test_blog_post._to_structured_data(website)[0]._render()

        self.assertNotIn("description", summary_markup)
        self.assertNotIn("dateModified", summary_markup)
        self.assertIn("description", detail_markup)
        self.assertIn("dateModified", detail_markup)

    def test_listing_structured_data_for_blog_and_index_pages(self):
        website = self.env.ref("website.default_website")
        controller = WebsiteBlog()

        with MockRequest(self.env, website=website):
            blog_listing = controller._prepare_blog_listing_structured_data(
                website,
                self.test_blog,
                self.test_blog_post,
            )
            index_listing = controller._prepare_blog_listing_structured_data(
                website,
                False,
                self.test_blog_post,
            )

        self.assertEqual(blog_listing[0]._render()["@type"], "Blog")
        self.assertEqual(index_listing[-1]._render()["@type"], "CollectionPage")
