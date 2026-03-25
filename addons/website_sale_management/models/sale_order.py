# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import _, api, fields, models
from odoo.exceptions import UserError


class SaleOrder(models.Model):
    _inherit = "sale.order"

    website_id = fields.Many2one(
        comodel_name="website",
        help="Website linked to this sales order.",
    )
    is_ecommerce_order = fields.Boolean(
        string="Is eCommerce Order",
        readonly=True,
        copy=False,
        help="Technical field indicating this order was created from the eCommerce flow.",
    )

    @api.model_create_multi
    def create(self, vals_list):
        if self.env.context.get("from_website_sale"):
            for vals in vals_list:
                vals.setdefault("is_ecommerce_order", True)
        return super().create(vals_list)

    def write(self, vals):
        if "website_id" in vals:
            blocked_orders = self.filtered(
                lambda order: order.is_ecommerce_order
            )
            if blocked_orders:
                raise UserError(_("You cannot modify Website on eCommerce orders."))
        return super().write(vals)

    def action_preview_sale_order(self):
        self.ensure_one()
        if self.website_id:
            # Update the context with the website used in the SO
            self.website_id._force()
        return super().action_preview_sale_order()
