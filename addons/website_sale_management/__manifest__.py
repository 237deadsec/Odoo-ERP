# Part of Odoo. See LICENSE file for full copyright and licensing details.

{
    "name": "Website Sale Management",
    "summary": "Link Sales Orders to a Website without eCommerce",
    "category": "Website/Website",
    "depends": ["website", "sale_management"],
    "auto_install": True,
    "data": [
        "views/sale_order_views.xml",
    ],
    'author': 'Odoo S.A.',
    "license": "LGPL-3",
}
