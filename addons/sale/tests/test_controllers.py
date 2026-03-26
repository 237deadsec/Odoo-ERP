# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.
from odoo.tests import HttpCase, tagged
from odoo.tools import mute_logger

from odoo.addons.base.tests.common import BaseUsersCommon, HttpCaseWithUserPortal, TransactionCase
from odoo.addons.sale.tests.common import SaleCommon


@tagged('post_install', '-at_install')
class TestAccessRightsControllers(BaseUsersCommon, HttpCase, SaleCommon):

    @mute_logger('odoo.addons.base.models.ir_model', 'odoo.addons.base.models.ir_rule')
    def test_access_controller(self):
        private_so = self.sale_order
        portal_so = self.sale_order.copy()
        portal_so.message_subscribe(self.user_portal.partner_id.ids)

        portal_so._portal_ensure_token()
        token = portal_so.access_token

        self.authenticate(None, None)

        # Test public user can't print an order without a token
        req = self.url_open(
            url='/my/orders/%s?report_type=pdf' % portal_so.id,
            allow_redirects=False,
        )
        self.assertEqual(req.status_code, 303)

        # or with a random token
        req = self.url_open(
            url='/my/orders/%s?access_token=%s&report_type=pdf' % (
                portal_so.id,
                "foo",
            ),
            allow_redirects=False,
        )
        self.assertEqual(req.status_code, 303)

        # but works fine with the right token
        req = self.url_open(
            url='/my/orders/%s?access_token=%s&report_type=pdf' % (
                portal_so.id,
                token,
            ),
            allow_redirects=False,
        )
        self.assertEqual(req.status_code, 200)

        self.authenticate(self.user_portal.login, self.user_portal.login)

        # do not need the token when logged in
        req = self.url_open(
            url='/my/orders/%s?report_type=pdf' % portal_so.id,
            allow_redirects=False,
        )
        self.assertEqual(req.status_code, 200)

        # but still can't access another order
        req = self.url_open(
            url='/my/orders/%s?report_type=pdf' % private_so.id,
            allow_redirects=False,
        )
        self.assertEqual(req.status_code, 303)


@tagged('post_install', '-at_install')
class TestSalesControllers(BaseUsersCommon, HttpCase, SaleCommon):
    def test_sales_portal_report(self):
        portal_so = self.sale_order.copy()
        portal_so.message_subscribe(self.user_portal.partner_id.ids)

        self.authenticate(None, None)

        req = self.url_open(portal_so.get_portal_url(report_type='pdf'), allow_redirects=False)
        self.assertEqual(req.status_code, 200)
        self.assertEqual(req.headers['content-disposition'], f"inline; filename*=UTF-8''Quotation_{portal_so.name}.pdf")

        req = self.url_open(portal_so.get_portal_url(report_type='pdf', download=True), allow_redirects=False)
        self.assertEqual(req.status_code, 200)
        self.assertEqual(req.headers['content-disposition'], f"attachment; filename*=UTF-8''Quotation_{portal_so.name}.pdf")


@tagged('post_install', '-at_install')
class TestSaleSignature(HttpCaseWithUserPortal):

    def test_01_portal_sale_signature_tour(self):
        """The goal of this test is to make sure the portal user can sign SO."""

        portal_user_partner = self.partner_portal
        # create a SO to be signed
        sales_order = self.env['sale.order'].create({
            'name': 'test SO',
            'partner_id': portal_user_partner.id,
            'state': 'sent',
            'require_payment': False,
        })
        self.env['sale.order.line'].create({
            'order_id': sales_order.id,
            'product_id': self.env['product.product'].create({'name': 'A product'}).id,
        })

        # must be sent to the user so he can see it
        email_act = sales_order.action_quotation_send()
        email_ctx = email_act.get('context', {})
        sales_order.with_context(**email_ctx).message_post_with_source(
            self.env['mail.template'].browse(email_ctx.get('default_template_id')),
            subtype_xmlid='mail.mt_comment',
        )

        self.start_tour("/", 'sale_signature', login="portal")


@tagged('post_install', '-at_install')
class TestSaleOrderNotificationButton(TransactionCase):
    """Test the final rendering context to ensure the button is properly translated
    for each recipient's language, checking both the 'View' and the type_name. """

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.env['res.lang']._activate_lang('fr_FR')
        cls.partner_en = cls.env['res.partner'].create({
            'name': 'English Customer',
            'lang': 'en_US',
            'email': 'en@example.com',
        })
        cls.partner_fr = cls.env['res.partner'].create({
            'name': 'French Customer',
            'lang': 'fr_FR',
            'email': 'fr@example.com',
        })
        cls.sale_order = cls.env['sale.order'].create({
            'partner_id': cls.partner_en.id,
        })
        cls.sale_order.action_confirm()
        cls.message = cls.env['mail.message'].create({
            'model': 'sale.order',
            'res_id': cls.sale_order.id,
            'body': 'Testing button translation',
            'message_type': 'comment',
        })

    def test_notification_button_translation(self):
        recipients_data = [
            {'id': self.partner_en.id, 'lang': 'en_US', 'type': 'customer', 'notif': 'email',
             'groups': []},
            {'id': self.partner_fr.id, 'lang': 'fr_FR', 'type': 'follower', 'notif': 'email',
             'groups': []},
        ]

        iterator = self.sale_order._notify_get_classified_recipients_iterator(
            message=self.message,
            recipients_data=recipients_data,
            msg_vals={'model': 'sale.order'}
        )
        results = {lang: group for lang, render_values, group in iterator}

        button_en = results['en_US'].get('button_access', {}).get('title', '')
        button_fr = results['fr_FR'].get('button_access', {}).get('title', '')

        self.assertNotEqual(
            button_en,
            button_fr,
            "The button text is identical, the ORM cache was not properly cleaned."
        )

        self.assertEqual(
            button_en,
            "View Sales Order",
            f"Expected 'View Sales Order', got '{button_en}'"
        )
        self.assertEqual(
            button_fr,
            "Voir Commande client",
            f"Expected 'Voir Commande client', got '{button_fr}'"
        )
