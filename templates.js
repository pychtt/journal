"use strict";
// คลังเทมเพลต: คัดเฉพาะที่น่าได้ใช้จริง เพิ่มแบบใหม่ได้โดยเพิ่มหนึ่งรายการในหมวดนั้น
const TEMPLATES = Object.entries({
  "Work": [
    ["braindump", "Brain dump", [T("all", "Everything on my mind", 8), C("next", "Next actions")]],
    ["project", "Project planner", [I("name", "Project name"), T("why", "Goal and outcome"), G("tasks", "Tasks", ["Task", "Due", "Status"]), T("risk", "Risks")]],
    ["meeting", "Meeting notes", [I("topic", "Topic"), I("who", "Attendees"), T("notes", "Notes", 8), C("action", "Action items")]],
    ["decision", "Decision helper", [I("q", "I'm deciding about"), G("opt", "Options", ["Option", "Pros", "Cons", "Score"]), T("pick", "My choice and why")]],
  ],
  "Reflect": [
    ["journal", "Free journal", [I("title", "Title"), T("body", "Write freely", 14)]],
    ["worry", "Worry dump", [T("worry", "What am I worried about?", 6), C("control", "What I can control"), T("release", "What I'll let go")]],
  ],
  "Life": [
    ["wishlist", "Wishlist", [G("list", "Things I want", ["Item", "Price", "Added on", "Still want it?"])]],
    ["bucket", "Bucket list", [C("list", "Things to do someday")]],
  ],
}).flatMap(([cat, list]) => list.map(([id, name, fields]) => ({ id, cat, name, fields })));
