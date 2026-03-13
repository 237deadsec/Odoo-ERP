from odoo import api, models


class SaleOrder(models.Model):
    _inherit = 'sale.order'

    @api.model
    def default_get(self, fields):
        defaults = super().default_get(fields)
        opportunity_id = self.env.context.get('default_opportunity_id')
        if self.env.context.get('is_sale_order') and opportunity_id and self.env.user.has_group('project.group_project_user'):
            opportunity = self.env['crm.lead'].browse(opportunity_id)
            if opportunity.project_ids:
                defaults['project_id'] = opportunity.project_ids.sorted('id')[-1].id
        return defaults

    @api.model_create_multi
    def create(self, vals_list):
        sale_orders = super().create(vals_list)
        if self.env.context.get('is_sale_order') and sale_orders and self.env.user.has_group('project.group_project_user'):
            highest_so = sale_orders.sorted('id')[-1]
            for project in highest_so.opportunity_id.project_ids:
                if not project.sale_order_id:
                    project.sudo().reinvoiced_sale_order_id = highest_so.id
        return sale_orders
