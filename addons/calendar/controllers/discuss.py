# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo.http import request
from odoo.addons.mail.controllers.discuss.channel import DiscussChannelWebclientController
from odoo.addons.mail.tools.discuss import Store


class CalendarDiscussChannelWebclientController(DiscussChannelWebclientController):
    @classmethod
    def _process_request_for_all(cls, store: Store, name, params):
        super()._process_request_for_all(store, name, params)
        if name == "/discuss/channel/messages" and store.data_id:
            user_id = int(store.data_id)
            store.add_global_values(userMeetingStatuses=request.env["res.users"]._get_user_meeting_statuses(user_id))
