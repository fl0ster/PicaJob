"""The ``generic`` parser's salary, work-mode and board-category hooks (JSON-LD, then text)."""

from pica_jobsources import generic


def test_generic_parse_salary_reads_jsonld_then_text():
    page = (
        '<html><script type="application/ld+json">{"@type": "JobPosting", "title": "Dev", '
        '"baseSalary": {"currency": "EUR", "value": {"value": 5000, "unitText": "MONTH"}}}</script></html>'
    )
    assert generic.parse_salary(page)["max"] == 5000
    text_page = "<html><body><main><p>" + "x " * 120 + "</p><p>Salary: 7 000 PLN</p></main></body></html>"
    assert generic.parse_salary(text_page)["min"] == 7000


def test_generic_parse_work_mode_reads_jsonld_then_text():
    page = (
        '<html><head><script type="application/ld+json">'
        '{"@type": "JobPosting", "title": "Dev", "jobLocationType": "TELECOMMUTE"}'
        "</script></head><body></body></html>"
    )
    assert generic.parse_work_mode(page) == "remote"
    text_page = "<html><body><main><p>" + "x " * 120 + "</p><p>Hybrid work in Berlin</p></main></body></html>"
    assert generic.parse_work_mode(text_page) == "hybrid"


def test_generic_parse_board_category_reads_jsonld():
    html = (
        "<html><head><script type='application/ld+json'>"
        '{"@type": "JobPosting", "title": "Dev", "occupationalCategory": "Software Development"}'
        "</script></head><body></body></html>"
    )
    assert generic.parse_board_category(html) == "Software Development"
    assert generic.parse_board_category("<html><body>Nothing</body></html>") == ""
