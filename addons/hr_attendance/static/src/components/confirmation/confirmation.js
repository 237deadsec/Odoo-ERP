import { Component } from "@odoo/owl";
import { registry } from "@web/core/registry";
import { deserializeDateTime } from "@web/core/l10n/dates";
import { AttendanceVideoStream } from "@hr_attendance/components/attendance_video_stream/attendance_video_stream";

const { DateTime } = luxon;

export class KioskConfirmation extends Component {
    static template = "hr_attendance.public_kiosk_confirmation";
    static components = {
        AttendanceVideoStream,
    };
    static props = {
        employeeData: { type: Object },
        kioskConfirm: { type: Function },
        backToManualSelection: { type: Function },
        captureCheckInImage: { type: Boolean },
        exposeCamera: { type: Function, optional: true },
    };

    setup() {
        this.formatDateTime = registry.category("formatters").get("datetime");
        this.formatFloatTime = registry.category("formatters").get("float_time");
        this.employeeName = this.props.employeeData.employee_name;
        this.employeeAvatar = this.props.employeeData.employee_avatar;
        this.hoursToday = this.formatFloatTime(this.props.employeeData.hours_today);
        this.attendance = this.props.employeeData.attendance;
        this.captureCheckInImage = this.props.captureCheckInImage;
        this.timeRightNow = this.formatDateTime(DateTime.now());
        this.check_in_time = this.formatDateTime(
            this.attendance.check_in && deserializeDateTime(this.attendance.check_in)
        );
        this.check_out_time = this.formatDateTime(
            this.attendance.check_out && deserializeDateTime(this.attendance.check_out)
        );
        this.isEmployeeSingleCheckIn = this.props.employeeData.is_employee_single_checkin;
        if (this.props.employeeData.display_overtime) {
            this.overtimeToday = this.formatFloatTime(this.props.employeeData.overtime_today);
            this.totalOvertime = this.formatFloatTime(this.props.employeeData.total_overtime);
        }
    }
}
