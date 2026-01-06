import odoo.tests


class TestWebsiteHrRecruitmentSkillsForm(odoo.tests.HttpCase):
    def test_tour_website_recruitment_skills(self):
        department = self.env['hr.department'].create({'name': 'guru team'})
        self.env['hr.job'].create({
            'name': 'Guru',
            'is_published': True,
            'department_id': department.id,
        })
        with odoo.tests.RecordCapturer(self.env['hr.applicant']) as capt:
            self.start_tour("/jobs", 'website_hr_recruitment_skills_tour')
        # check result
        self.assertEqual(len(capt.records), 1)
        self.assertEqual(len(capt.records.applicant_skill_ids), 1)
