from collections import defaultdict
from lxml import etree


from odoo import _, api, fields, models
from odoo.addons.account.tools import dict_to_xml


class PdpFlow10Buider(models.AbstractModel):
    """Build Flow 10 payloads for a flow"""
    _name = "pdp.flow.10.builder"
    _description = "Flow 10 XML Builder"

    @api.model
    def _build_payload(self, flow):
        valid_moves = flow.move_ids - flow.error_move_ids
        if not valid_moves:
            return False

        payload = {}

        if flow.report_type == 'transaction':
            self._add_transacitons(payload, flow, valid_moves)
        # else:
        #     body = self._get_payments(flow)

        documnent = {
            '_tag': 'Report',
        }
        xml = dict_to_xml(
            node=documnent,
            nsmap={'xsi': 'http://www.w3.org/2001/XMLSchema-instance'},
        )
        payload = etree.tostring(xml, pretty_print=True, xml_declaration=True, encoding='UTF-8').decode()
        return payload

    @api.model
    def _add_transacitons(self, payload, flow, valid_moves):
        invoices = []
        for move in valid_moves:
            document_node = {}
            vals = defaultdict(dict)
            vals.update({
                'invoice': move,
                'document_type': 'invoice',
                'currency_id': move.currency_id,
            })
            invoice = {
                '_tag': 'Invoice',
                'Id': {'_text': move.name},
                'IssueDate': {'_text': self._format_date(move.invoice_date)},
                'TypeCode': {'_text': self._get_move_typecode(move)},
                'CurrencyCode': {'_text': move.currency_id.name},
                'DueDate': {'_text': self._format_date(move.invoice_date_due or move.invoice_date or move.date)},
            }
            if (tax_due_date_type_code := self._get_move_tax_due_date_type_code(move)):
                invoice['TaxDueDateTypeCode'] = {'_text': tax_due_date_type_code}
            # TODO: ADD INVOICE NOTE HANDLING
            invoice['BusinessProcess'] = {
                'Id': {'_texte': ''},
                'TypeID': {'_texte': 'urn.cpro.gouv.fr:1p0:ereporting'},
            }
            invoices.append(invoice)
        payload['TransactionsReport'] = invoices

    def _get_move_business_process_id(self, move):
        """Determine billing framework code (TT-28) from invoice"""
        product_lines = move.invoice_line_ids.filtered(lambda ln: ln.display_type == 'product')
        scopes = set(product_lines.tax_ids.mapped('tax_scope'))
        if 'service' in scopes:
            if 'consu' in scopes:
                prefix = 'M'
            else:
                prefix = 'S'
        else:
            prefix = 'B'

        if move._is_downpayment():
            if any(line.display_type == 'product' and not line.is_downpayment for line in move.invoice_line_ids):
                suffix = '4'
            else:
                suffix = '2' if move.payment_state in ('paid', 'reversed') else '1'
        else:
            suffix = '1'
        return f'{prefix}{suffix}'


    @api.model
    def _get_move_typecode(self, move):
        if move.journal_id.is_self_billing:
            return '389' if move.is_inbound() else '261'
        else:
            return '380' if move.is_inbound() else '381'

    def _get_move_tax_due_date_type_code(self, move):
        """Return TT-24 based on BT-8 with required transcodings."""
        # TODO: implement logic
        # Should only be '5' when invoice is service (or mixed ?) and some services are subject to VAT invoice date.
        # Should be UNTDID 2475 Subset:
        # 5 Date of invoice
        # 29 Date of delivery of goods to establishments/domicile/site
        # 72 Payment date
        return '5'

    @api.model
    def _get_payments(self, flow):
        return {
            'PaymentsReport': {
                **self._get_report_period(flow),
            }
        }

    @api.model
    def _get_report_period(self, flow):
        return {
            'ReportPeriod': {
                'StartDate': self._format_date(flow.period_start or flow.reporting_date),
                'EndDate': self._format_date(flow.period_end or flow.reporting_date),
            }
        }

    # @api.model
    # def _report_document(self, flow):
    #     flow._ensure_tracking_id()
    #     return {
    #         'ReportDocument': {
    #             'Id': {'_text': flow.tracking_id},
    #             'Name': 'Flux 10 Report 2025-09-01',
    #         }
    #     }
    def _format_date(self, date):
        # TODO: date can be falsy ? can be str ?
        """Format date as YYYYMMDD string."""
        if not date:
            return ''
        if isinstance(date, str):
            date = fields.Date.from_string(date)
        return date.strftime('%Y%m%d')
