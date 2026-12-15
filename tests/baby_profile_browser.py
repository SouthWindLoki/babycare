"""Run with Python Playwright in babycare-test:1 from the project root."""
import os
import subprocess
import tempfile

from playwright.sync_api import expect, sync_playwright


def check_profile(browser, base, width):
    touch = width <= 768
    options = {"user_agent": "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"} if width == 768 else {}
    page = browser.new_page(viewport={"width": width, "height": 800}, has_touch=touch, **options)
    page.set_default_timeout(5000)
    page.goto(base)
    button = page.get_by_role("button", name="宝宝档案", exact=True)
    dialog = page.get_by_role("dialog", name="宝宝档案")
    if touch:
        expect(button).to_be_in_viewport()
        assert button.bounding_box()["height"] >= 48
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        button.tap()
        expect(dialog).to_be_visible()
        assert dialog.evaluate("node => node.scrollWidth <= node.clientWidth")
        expect(dialog.locator("#profile-name")).to_have_text("妮妮")
        expect(dialog.locator("#profile-age")).to_contain_text("2026年6月8日出生")
        expect(dialog.locator("#profile-height")).to_contain_text("66.2 cm")
        expect(dialog.locator("#profile-height")).to_contain_text("12月8日")
        expect(dialog.locator("#profile-weight")).to_contain_text("7.4 kg")
        expect(dialog.locator("#profile-weight")).to_contain_text("12月9日")
        page.keyboard.press("Escape")
        expect(dialog).to_be_hidden()
        expect(button).to_be_focused()
        button.click()
        page.mouse.click(2, 2)
        expect(dialog).to_be_hidden()
        button.press("Space")
        dialog.get_by_role("button", name="关闭宝宝档案").click()
        expect(dialog).to_be_hidden()
        page.locator("#records-tab").click()
        expect(page.locator("#records-panel")).to_be_visible()
        page.locator("#overview-tab").click()
        page.locator('[data-record="feeding"]').click()
        expect(page.locator("#record-drawer")).to_be_visible()
        page.keyboard.press("Escape")
        button.click()
        link = dialog.get_by_role("link", name="成长里程碑")
    else:
        link = page.locator(".baby-summary .profile-milestones")
        expect(page.locator("#profile-open")).to_be_hidden()
        expect(link).to_be_in_viewport()
        page.set_viewport_size({"width": 390, "height": 800})
        button.press("Enter")
        expect(dialog.locator(".profile-milestones")).to_be_visible()
        page.set_viewport_size({"width": width, "height": 800})
        expect(dialog).to_be_hidden()
        expect(link).to_be_in_viewport()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    expect(page.locator(".profile-milestones")).to_have_count(1)
    assert link.bounding_box()["height"] >= 48
    link.click()
    expect(page).to_have_url(base + "/growth-milestones.html")
    expect(page.locator("h1")).to_contain_text("成长里程碑")
    back = page.get_by_role("button", name="返回", exact=True)
    expect(back).to_be_in_viewport()
    expect(back.locator(".action-icon")).to_have_text("←")
    expect(page.locator("h1")).to_have_count(1)
    title = page.locator(".topbar h1.operation-brand")
    expect(title).to_have_text("成长里程碑")
    assert title.bounding_box()["x"] > width / 2
    assert title.bounding_box()["height"] < 40
    assert back.bounding_box()["height"] >= 48
    expect(back).to_have_css("background-color", "rgb(233, 228, 216)")
    if touch:
        back.tap()
        expect(dialog).to_be_visible()
    else:
        back.press("Enter")
    expect(link).to_be_focused()
    page.close()
    print(f"{width}px passed")


def check_milestones(browser, base):
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    page.goto(base + "/growth-milestones.html")
    page.locator("#milestone-back").tap()
    expect(page.locator("#baby-profile")).to_be_visible()
    page.locator(".profile-milestones").tap()
    cards = page.locator(".milestone-pending-card:visible")
    toggle = page.locator("#pending-toggle")
    expect(page.locator("#pending-count")).to_have_text("15 项")
    for width in (1280, 621, 620, 320, 390):
        page.set_viewport_size({"width": width, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if width > 620:
            expect(cards).to_have_count(15)
            expect(toggle).to_be_hidden()
            continue
        expect(cards).to_have_count(3)
        assert len({card.bounding_box()["y"] for card in cards.all()}) == 1
        expect(cards.first.locator("strong")).to_be_hidden()
        cards.last.press("Tab")
        expect(toggle).to_be_focused()
        toggle.tap()
        expect(toggle).to_have_text("收起")
        expect(cards).to_have_count(15)
        toggle.tap()
        expect(toggle).to_have_text("展开全部")
        expect(cards).to_have_count(3)

    cards.first.tap()
    page.get_by_role("button", name="关闭", exact=True).click()
    expect(page.locator("#milestone-dialog")).to_be_hidden()
    expect(page.locator("#recorded-count")).to_have_text("0 项")
    for remaining in range(14, -1, -1):
        title = cards.first.get_attribute("aria-label")
        cards.first.tap()
        expect(page.locator("#milestone-dialog-title")).to_have_text(title)
        page.locator("#milestone-submit").click()
        expect(page.locator("#pending-count")).to_have_text(f"{remaining} 项")
        expect(page.locator(".milestone-event-meta").get_by_text(title, exact=True)).to_be_visible()
        expect(page.locator("#toast")).to_have_text("成长成就已记录")
        expect(cards).to_have_count(min(remaining, 3))
        if remaining <= 3:
            expect(toggle).to_be_hidden()
        else:
            expect(toggle).to_be_visible()
    page.close()


def run(base):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 390, "height": 800})
        page.goto(base)
        page.wait_for_selector("#today-label:not(:empty)")
        page.locator("#profile-open").click()
        expect(page.locator("#profile-age")).to_contain_text("未填写")
        expect(page.locator(".profile-growth strong")).to_have_text(["未记录", "未记录"])
        for path, data in [
            ("baby", {"name": "妮妮", "birthday": "2026-06-08"}),
            ("lengths", {"measuredOn": "2026-12-08", "lengthCm": 66.2}),
            ("weights", {"measuredOn": "2026-12-09", "weightGrams": 7400}),
            ("weights", {"measuredOn": "2026-12-03", "weightGrams": 7200}),
        ]:
            response = page.request.put(f"{base}/api/{path}", data=data, headers={"X-Today": "2026-12-15"})
            assert response.ok, response.text()
        page.close()
        for width in (320, 390, 768, 900, 1280):
            check_profile(browser, base, width)
        check_milestones(browser, base)
        browser.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory:
        with subprocess.Popen(
            ["node", "--experimental-sqlite", "server.js"],
            env=dict(os.environ, PORT="0", DATA_DIR=directory),
            stdout=subprocess.PIPE, text=True,
        ) as server:
            try:
                port = server.stdout.readline().strip().split(":")[-1]
                run(f"http://127.0.0.1:{port}")
            finally:
                server.terminate()
