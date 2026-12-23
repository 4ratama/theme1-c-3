// ===== 1. データの保存と読み込み =====
// 今はこのブラウザの中 (localStorage) に保存している。
// Firebase を入れるときは、この store の中身を Firestore 版に差し替える。
// 1人分のデータ: { id, name, role, answers: { "2026-12-17": "eat", ... }, createdAt }
const store = (() => {
	const KEY = "ouchi-bangohan";
	let data = { size: 4, members: [] };
	let listener = () => {};

	// 昔の形 (status と statusDate が1つだけ) で保存されたデータを新しい形に直す
	function migrate(saved) {
		const members = saved.members.map((m) => {
			const answers = { ...(m.answers || {}) };
			if (m.status && m.statusDate && !answers[m.statusDate]) answers[m.statusDate] = m.status;
			return { id: m.id, name: m.name, role: m.role || null, answers, createdAt: m.createdAt };
		});
		// 昨日より前の答えはもう使わないので捨てる
		const now = today();
		for (const m of members) {
			for (const date of Object.keys(m.answers)) {
				if (date < now) delete m.answers[date];
			}
		}
		return { size: saved.size || 4, members };
	}

	function load() {
		try {
			const saved = JSON.parse(localStorage.getItem(KEY));
			if (saved && Array.isArray(saved.members)) data = migrate(saved);
		} catch (e) {
			console.error("読み込めませんでした", e);
		}
	}

	function commit(next) {
		try {
			localStorage.setItem(KEY, JSON.stringify(next));
		} catch (e) {
			console.error(e);
			alert("保存できませんでした。ブラウザの設定を確認してください。");
			return;
		}
		data = next;
		listener(data);
	}

	return {
		// データが変わるたびに callback が呼ばれる (Firestore の onSnapshot にあたる)
		subscribe(callback) {
			listener = callback;
			load();
			listener(data);
			// 同じブラウザの別のタブで変わったときも反映する
			window.addEventListener("storage", () => {
				load();
				listener(data);
			});
		},
		async setSize(size) {
			commit({ ...data, size });
		},
		async addMember(name, role) {
			const member = {
				id: Date.now().toString(36) + Math.random().toString(36).slice(2),
				name,
				role,
				answers: {},
				createdAt: Date.now(),
			};
			commit({ ...data, members: [...data.members, member] });
		},
		async setStatus(id, status, date) {
			commit({
				...data,
				members: data.members.map((m) =>
					m.id === id ? { ...m, answers: { ...m.answers, [date]: status } } : m
				),
			});
		},
		// 登録した人を消す (その人の答えもすべて消える)
		async removeMember(id) {
			commit({ ...data, members: data.members.filter((m) => m.id !== id) });
		},
		// その日の答えだけ全員分消す (家族の登録は消さない)
		async clearStatuses(date) {
			commit({
				...data,
				members: data.members.map((m) => {
					const answers = { ...m.answers };
					delete answers[date];
					return { ...m, answers };
				}),
			});
		},
	};
})();

// ===== 2. 日付 (日本時間で "2026-12-17" の形) =====
function today() {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Tokyo",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(new Date());
}

// "2026-12-17" の n日後
function addDays(dateStr, n) {
	const [y, m, d] = dateStr.split("-").map(Number);
	const date = new Date(Date.UTC(y, m - 1, d + n));
	return date.toISOString().slice(0, 10);
}

function dayInfo(dateStr) {
	const [y, m, d] = dateStr.split("-").map(Number);
	const weekday = new Date(y, m - 1, d).getDay();
	return { wd: "日月火水木金土"[weekday], day: weekday, md: `${m}/${d}` };
}

// ===== 3. 決まりごと =====
const ROLES = [
	{ key: "grandpa", label: "おじいちゃん", icon: "icons/grandpa.svg" },
	{ key: "grandma", label: "おばあちゃん", icon: "icons/grandma.svg" },
	{ key: "dad", label: "お父さん", icon: "icons/dad.svg" },
	{ key: "mom", label: "お母さん", icon: "icons/mom.svg" },
	{ key: "daughter", label: "娘", icon: "icons/daughter.svg" },
	{ key: "son", label: "息子", icon: "icons/son.svg" },
];
// ロールを選ばなかった人のアイコン
const DEFAULT_ICON = "icons/other.svg";

// アイコン画像の <img> を作る (飾りなので alt は空。名前は隣の文字で読める)
function iconImage(src) {
	const img = document.createElement("img");
	img.src = src;
	img.alt = "";
	img.width = 100;
	img.height = 100;
	return img;
}
const STATUSES = [
	["eat", "食べる"],
	["skip", "食べない"],
	["undecided", "未定"],
];

const $ = (id) => document.getElementById(id);

let state = { size: 4, members: [] };
// いま見ている画面。mode は today / tomorrow / week、selected は週間予定で選んだ日
const ui = { mode: "today", selected: today(), role: null };

function viewDate() {
	if (ui.mode === "today") return today();
	if (ui.mode === "tomorrow") return addDays(today(), 1);
	const t = today();
	return ui.selected >= t && ui.selected <= addDays(t, 6) ? ui.selected : t;
}

function statusOn(member, date) {
	return member.answers[date] ?? null;
}

// その日の人数を数える
function countsFor(date) {
	const counts = { eat: 0, skip: 0, undecided: 0, none: 0 };
	for (const m of state.members) counts[statusOn(m, date) ?? "none"] += 1;
	return counts;
}

function titleOf(date) {
	if (date === today()) return "今日";
	if (date === addDays(today(), 1)) return "明日";
	const { md, wd } = dayInfo(date);
	return `${md}(${wd})`;
}

// ===== 4. 画面を描く (+1 はせず、毎回全員分を数え直す) =====
function setText(el, value) {
	const text = String(value);
	if (el.textContent !== text) {
		el.textContent = text;
		replay(el, "bump");
	}
}

// アニメーションをもう一度流す
function replay(el, className) {
	el.classList.remove(className);
	void el.offsetWidth;
	el.classList.add(className);
}

function avatarOf(role) {
	return ROLES.find((r) => r.key === role) || null;
}

function createCard(member) {
	const li = document.createElement("li");
	li.className = "family-card";
	li.dataset.id = member.id;

	const head = document.createElement("div");
	head.className = "card-head";
	const avatar = document.createElement("span");
	avatar.className = "avatar";
	avatar.setAttribute("aria-hidden", "true");
	const name = document.createElement("span");
	name.className = "member-name";
	head.append(avatar, name);

	const buttons = document.createElement("div");
	buttons.className = "card-buttons";
	for (const [value, label] of STATUSES) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "status-btn";
		button.dataset.status = value;
		button.dataset.id = member.id;
		button.textContent = label;
		buttons.append(button);
	}
	const remove = document.createElement("button");
	remove.type = "button";
	remove.className = "delete-btn";
	remove.dataset.id = member.id;
	remove.textContent = "−";
	buttons.append(remove);
	li.append(head, buttons);
	return li;
}

function updateCard(li, member, date) {
	const role = avatarOf(member.role);
	const avatar = li.querySelector(".avatar");
	const src = role ? role.icon : DEFAULT_ICON;
	if (avatar.dataset.src !== src) {
		avatar.replaceChildren(iconImage(src));
		avatar.dataset.src = src;
	}
	avatar.className = "avatar" + (role ? ` role-${role.key}` : "");
	li.querySelector(".member-name").textContent = member.name;
	li.querySelector(".delete-btn").setAttribute("aria-label", `${member.name}を削除`);

	const status = statusOn(member, date);
	// 同じ日の中で答えが変わったときだけ、押したボタンを弾ませる
	const changed = li.dataset.date === date && li.dataset.status !== undefined && li.dataset.status !== String(status);
	for (const button of li.querySelectorAll(".status-btn")) {
		const on = button.dataset.status === status;
		button.classList.toggle("selected", on);
		button.setAttribute("aria-pressed", String(on));
		if (on && changed) replay(button, "just-selected");
	}
	li.dataset.date = date;
	li.dataset.status = String(status);
}

function renderCards(date) {
	const list = $("status-list");
	const existing = new Map([...list.children].map((li) => [li.dataset.id, li]));
	state.members.forEach((member, i) => {
		let li = existing.get(member.id);
		if (li) existing.delete(member.id);
		else li = createCard(member);
		updateCard(li, member, date);
		if (list.children[i] !== li) list.insertBefore(li, list.children[i] || null);
	});
	existing.forEach((li) => li.remove());
}

function renderWeek() {
	const strip = $("week-strip");
	strip.hidden = ui.mode !== "week";
	if (ui.mode !== "week") return;

	const start = today();
	const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
	const box = $("week-days");

	// 日付が変わったときだけ作り直す (ふだんは中身だけ更新して、タップの動きを保つ)
	if (box.dataset.start !== start) {
		box.replaceChildren();
		box.dataset.start = start;
		dates.forEach((date, i) => {
			const { wd, day, md } = dayInfo(date);
			const button = document.createElement("button");
			button.type = "button";
			button.className = "day-col";
			button.dataset.date = date;
			button.innerHTML =
				`<span class="day-tag">${i === 0 ? "今日" : i === 1 ? "明日" : ""}</span>` +
				`<span class="day-wd${day === 0 ? " sun" : day === 6 ? " sat" : ""}">${wd}</span>` +
				`<span class="day-date">${md}</span>` +
				`<span class="day-num">0</span>` +
				`<span class="day-unit">人分</span>` +
				`<span class="day-unanswered"></span>`;
			box.append(button);
		});
	}

	const selected = viewDate();
	let sum = 0;
	for (const button of box.children) {
		const date = button.dataset.date;
		const counts = countsFor(date);
		sum += counts.eat;
		setText(button.querySelector(".day-num"), counts.eat);
		button.querySelector(".day-unanswered").textContent = counts.none > 0 ? `未${counts.none}` : "";
		button.classList.toggle("selected", date === selected);
		button.setAttribute("aria-pressed", String(date === selected));
		button.setAttribute(
			"aria-label",
			`${dayInfo(date).md} ${dayInfo(date).wd}曜日 ${counts.eat}人分、まだ答えていない${counts.none}人`
		);
	}
	setText($("week-sum"), sum);
}

function render() {
	const date = viewDate();
	const counts = countsFor(date);

	for (const [id, mode] of [["tab-today", "today"], ["tab-tomorrow", "tomorrow"], ["tab-week", "week"]]) {
		$(id).classList.toggle("active", ui.mode === mode);
		if (ui.mode === mode) $(id).setAttribute("aria-current", "page");
		else $(id).removeAttribute("aria-current");
	}

	renderWeek();

	const title = titleOf(date);
	$("summary-title").textContent = title;
	$("reset-btn").textContent = `${title}の答えを全部消す`;
	setText($("eat-count"), counts.eat);
	setText($("eat-num"), counts.eat);
	setText($("skip-num"), counts.skip);
	setText($("undecided-num"), counts.undecided);
	setText($("unanswered-num"), counts.none);

	renderCards(date);

	if (document.activeElement !== $("family-size")) $("family-size").value = state.size;

	const full = state.members.length >= state.size;
	$("add-open-btn").disabled = full;
	$("full-message").hidden = !full;
	if (full) $("add-form").hidden = true;
}

// タブや日を切り替えたとき、画面をふわっと切り替える
function switchView() {
	render();
	replay($("summary"), "fade-in");
	replay($("status-list"), "fade-in");
}

// ===== 5. ロールのアイコンを選ぶ =====
function buildRolePicker() {
	const picker = $("role-picker");
	for (const role of ROLES) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "role-btn";
		button.dataset.role = role.key;
		button.setAttribute("aria-pressed", "false");
		const avatar = document.createElement("span");
		avatar.className = `avatar role-${role.key}`;
		avatar.setAttribute("aria-hidden", "true");
		avatar.append(iconImage(role.icon));
		button.append(avatar, role.label);
		picker.append(button);
	}
}

function selectRole(key) {
	const input = $("name-input");
	const previous = avatarOf(ui.role);
	ui.role = ui.role === key ? null : key;
	for (const button of $("role-picker").children) {
		const on = button.dataset.role === ui.role;
		button.classList.toggle("selected", on);
		button.setAttribute("aria-pressed", String(on));
	}
	// 名前が空か、前に選んだロール名のままなら、ロール名を入れてあげる
	const chosen = avatarOf(ui.role);
	if (!input.value || (previous && input.value === previous.label)) {
		let suggested = chosen ? chosen.label : "";
		let suffix = 2;
		while (chosen && state.members.some((member) => member.name === suggested)) {
			suggested = `${chosen.label}${suffix++}`;
		}
		input.value = suggested;
	}
}

// ===== 6. 操作されたときの動き =====
$("role-picker").addEventListener("click", (event) => {
	const button = event.target.closest(".role-btn");
	if (button) selectRole(button.dataset.role);
});

$("status-list").addEventListener("click", (event) => {
	const button = event.target.closest(".status-btn");
	if (button) store.setStatus(button.dataset.id, button.dataset.status, viewDate());
});

// 登録した人を消す (確認してから、カードが縮んで消える)
$("status-list").addEventListener("click", (event) => {
	const button = event.target.closest(".delete-btn");
	if (!button) return;
	const member = state.members.find((m) => m.id === button.dataset.id);
	if (!member || !confirm(`${member.name}さんを消しますか？答えもすべて消えます。`)) return;
	button.closest(".family-card").classList.add("removing");
	setTimeout(() => store.removeMember(member.id), 250);
});

$("tab-today").addEventListener("click", () => {
	ui.mode = "today";
	switchView();
});
$("tab-tomorrow").addEventListener("click", () => {
	ui.mode = "tomorrow";
	switchView();
});
$("tab-week").addEventListener("click", () => {
	ui.mode = "week";
	ui.selected = viewDate();
	switchView();
});
$("week-days").addEventListener("click", (event) => {
	const button = event.target.closest(".day-col");
	if (!button) return;
	ui.selected = button.dataset.date;
	switchView();
});

$("add-open-btn").addEventListener("click", () => {
	$("add-form").hidden = false;
	$("add-message").textContent = "";
	$("name-input").focus();
});

$("add-form").addEventListener("submit", async (event) => {
	event.preventDefault();
	const name = $("name-input").value.trim();
	const message = $("add-message");

	if (!name) {
		message.textContent = "名前を入れてください";
		return;
	}
	if (state.members.some((m) => m.name === name)) {
		message.textContent = "同じ名前の人がいます";
		return;
	}
	if (state.members.length >= state.size) return;

	message.textContent = "";
	const role = ui.role;
	$("name-input").value = "";
	ui.role = null;
	for (const button of $("role-picker").children) {
		button.classList.remove("selected");
		button.setAttribute("aria-pressed", "false");
	}
	$("add-form").hidden = true;
	await store.addMember(name, role);
});

$("family-size").addEventListener("change", (event) => {
	const input = event.target;
	const size = Number(input.value);
	let error = "";

	if (!Number.isInteger(size) || size < 1 || size > 10) {
		error = "1〜10 の数字を入れてください";
	} else if (size < state.members.length) {
		error = `すでに${state.members.length}人登録しているので、それより少なくはできません`;
	}

	$("size-message").textContent = error;
	if (error) {
		input.value = state.size;
	} else {
		store.setSize(size);
	}
});

$("reset-btn").addEventListener("click", () => {
	const date = viewDate();
	if (confirm(`${titleOf(date)}の全員分の答えを削除します。\n家族の登録や、ほかの日の回答は削除されません。よろしいですか？`)) {
		store.clearStatuses(date);
	}
});

// ===== 7. 開始 =====
buildRolePicker();
store.subscribe((data) => {
	state = data;
	render();
});

// 開いたまま日付が変わったときのために、ときどき描き直す
let shownDate = today();
function refreshIfNewDay() {
	if (shownDate !== today()) {
		shownDate = today();
		render();
	}
}
setInterval(refreshIfNewDay, 60 * 1000);
document.addEventListener("visibilitychange", refreshIfNewDay);
