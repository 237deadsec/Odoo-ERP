from odoo.addons.account.tests.common import AccountTestInvoicingCommon
from odoo.tests import tagged
from odoo import Command


@tagged('post_install', '-at_install')
class TestAccountMoveLinePriceUnit(AccountTestInvoicingCommon):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()

        tax_a = cls.env['account.tax'].create({
            'name': 'Default product tax',
            'type_tax_use': 'purchase',
            'amount_type': 'percent',
            'amount': 10,
            'company_id': cls.env.company.id,
        })

        tax_b = cls.env['account.tax'].create({
            'name': 'Default product tax',
            'type_tax_use': 'purchase',
            'amount_type': 'percent',
            'amount': 20,
            'company_id': cls.env.company.id,
        })

        cls.product_a.taxes_id = tax_a

    def test_tax_mode_change_manual_price_unit_with_product(self):
        invoice = self.init_invoice('in_invoice', products=self.product_a)
        self.assertEqual(invoice.document_tax_mode, 'tax_excluded')
        invoice_expected_values = [{
            'amount_tax': 100,
            'untaxed_amount': 1000,
            'amount_total': 1100,
        }]

        line = invoice.line_ids.filtered(lambda line: line.account_type in ('asset_receivable', 'liability_payable'))
        self.assertEqual(line.price_unit, 1000)
        self.assertRecordValues(invoice, invoice_expected_values)

        line.price_unit = 2000
        new_invoice_expected_values = [{
            'amount_tax': 200,
            'untaxed_amount': 2000,
            'amount_total': 2200,
        }]
        self.assertRecordValues(invoice, new_invoice_expected_values)

        line.document_tax_mode = 'tax_included'
        self.assertEqual(line.price_unit, 2200)
        self.assertRecordValues(invoice, new_invoice_expected_values)

    def test_tax_mode_change_price_unit_without_product(self):
        pass

    def test_tax_mode_change_add_tax_with_product(self):
        pass

    def test_tax_mode_change_add_tax_without_product(self):
        pass
