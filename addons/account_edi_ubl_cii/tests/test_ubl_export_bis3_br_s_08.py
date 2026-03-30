# -*- coding: utf-8 -*-
from odoo import Command
from odoo.addons.account_edi_ubl_cii.tests.common import TestUblBis3Common
from odoo.tests import tagged
from lxml import etree

@tagged('post_install', '-at_install')
class TestUblExportBis3BRS08(TestUblBis3Common):

    @classmethod
    def setup_company_data(cls, company_name, chart_template=None, **kwargs):
        res = super().setup_company_data(company_name, chart_template=chart_template, **kwargs)
        res['company'].tax_calculation_rounding_method = 'round_globally'
        return res

    def test_br_s_08_rounding_discrepancy(self):
        """
        Test that TaxableAmount in the TaxTotal section equals the sum of LineExtensionAmount
        of the lines, even when there's a rounding discrepancy due to 'round_globally'.
        Rule [BR-S-08] for Peppol BIS3.
        """
        tax_21 = self.env['account.tax'].create({
            'name': '21%',
            'amount': 21.0,
            'amount_type': 'percent',
            'type_tax_use': 'sale',
        })

        # We create 100 lines of 1.555
        # Line net amount (rounded to 2 DP) = 1.56. Sum of lines = 156.00.
        # Total base (round_globally) = 100 * 1.555 = 155.50.
        # Peppol [BR-S-08] requires TaxableAmount = 156.00.
        invoice = self.env['account.move'].create({
            'move_type': 'out_invoice',
            'partner_id': self.partner_be.id,
            'invoice_line_ids': [
                Command.create({
                    'name': 'line',
                    'quantity': 1,
                    'price_unit': 1.555,
                    'tax_ids': [Command.set(tax_21.ids)],
                }) for i in range(100)
            ],
        })
        invoice.action_post()

        # Generate XML directly using the builder to avoid wizard complexity
        builder = invoice.partner_id.commercial_partner_id._get_edi_builder()
        xml_content, errors = builder._export_invoice(invoice)
        self.assertFalse(errors, "Export should not have errors")
        
        root = etree.fromstring(xml_content)
        ns = {
            'cac': "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
            'cbc': "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
        }

        # Check LineExtensionAmount sum
        line_extension_amounts = root.xpath('//cac:InvoiceLine/cbc:LineExtensionAmount/text()', namespaces=ns)
        self.assertEqual(len(line_extension_amounts), 100, "Should have 100 invoice lines")
        total_line_extension = sum(float(amt) for amt in line_extension_amounts)
        # 100 * 1.56 (rounded 1.555) = 156.00
        self.assertAlmostEqual(total_line_extension, 156.00, places=2, msg="Sum of LineExtensionAmount should be 156.00")

        # Check TaxableAmount in TaxTotal
        # We look for TaxSubtotal where TaxCategory/ID is 'S'
        taxable_amounts = root.xpath('//cac:TaxTotal/cac:TaxSubtotal[cac:TaxCategory/cbc:ID="S"]/cbc:TaxableAmount/text()', namespaces=ns)
        self.assertTrue(len(taxable_amounts) > 0, "Should have at least one TaxSubtotal for category S")
        
        # Without the fix, taxable_amount would be 155.50 (due to round_globally: 100 * 1.555 = 155.5)
        # With the fix, it MUST be 156.00 (sum of LineExtensionAmount)
        taxable_amount = float(taxable_amounts[0])
        self.assertEqual(taxable_amount, 156.00, "TaxableAmount should be 156.00 to satisfy [BR-S-08]")

    def test_br_s_08_merge_subtotals(self):
        """
        Test that multiple taxes with the same category and rate are merged into a single
        TaxSubtotal block in the XML, as required by Peppol.
        """
        tax_21_1 = self.env['account.tax'].create({
            'name': '21% (1)',
            'amount': 21.0,
            'amount_type': 'percent',
            'type_tax_use': 'sale',
        })
        tax_21_2 = self.env['account.tax'].create({
            'name': '21% (2)',
            'amount': 21.0,
            'amount_type': 'percent',
            'type_tax_use': 'sale',
            'price_include': True,  # Different config to ensure Odoo creates 2 details
        })

        invoice = self.env['account.move'].create({
            'move_type': 'out_invoice',
            'partner_id': self.partner_be.id,
            'invoice_line_ids': [
                Command.create({
                    'name': 'line 1',
                    'price_unit': 100.0,
                    'tax_ids': [Command.set(tax_21_1.ids)],
                }),
                Command.create({
                    'name': 'line 2',
                    'price_unit': 121.0,
                    'tax_ids': [Command.set(tax_21_2.ids)],
                }),
            ],
        })
        invoice.action_post()

        builder = invoice.partner_id.commercial_partner_id._get_edi_builder()
        xml_content, errors = builder._export_invoice(invoice)
        self.assertFalse(errors, "Export should not have errors")
        
        root = etree.fromstring(xml_content)
        ns = {
            'cac': "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
            'cbc': "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
        }

        # Check number of TaxSubtotal for S 21.0
        subtotals = root.xpath('//cac:TaxTotal/cac:TaxSubtotal[cac:TaxCategory[cbc:ID="S" and cbc:Percent="21.0"]]', namespaces=ns)
        self.assertEqual(len(subtotals), 1, "There should be exactly one TaxSubtotal for S 21.0%")

        # Taxable amount check: 100.0 (line 1) + 100.0 (line 2, since 121.0 tax included is 100.0 + 21.0) = 200.0
        taxable_amount = float(subtotals[0].xpath('./cbc:TaxableAmount/text()', namespaces=ns)[0])
        self.assertEqual(taxable_amount, 200.0, "Merged TaxableAmount should be 200.0")

        # Tax amount check: 21.0 + 21.0 = 42.0
        tax_amount = float(subtotals[0].xpath('./cbc:TaxAmount/text()', namespaces=ns)[0])
        self.assertEqual(tax_amount, 42.0, "Merged TaxAmount should be 42.0")
