import { renderToString } from "react-dom/server";
import { useEffect, useMemo, useRef, useState } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
// client/src/api/students.js
async function request(path, options) {
	const response = await fetch(path, {
		headers: { "Content-Type": "application/json" },
		...options
	});
	if (response.status === 204) return null;
	const body = await response.json().catch(() => ({}));
	if (!response.ok) {
		const error = new Error(body.error?.message || "Request failed.");
		error.code = body.error?.code;
		error.fields = body.error?.fields || {};
		throw error;
	}
	return body.data;
}
var studentApi = {
	list: () => request("/api/students"),
	get: (id) => request(`/api/students/${encodeURIComponent(id)}`),
	create: (student) => request("/api/students", {
		method: "POST",
		body: JSON.stringify(student)
	}),
	update: (id, student) => request(`/api/students/${encodeURIComponent(id)}`, {
		method: "PATCH",
		body: JSON.stringify(student)
	}),
	remove: (id) => request(`/api/students/${encodeURIComponent(id)}`, { method: "DELETE" })
};
// client/src/validation/student.js
var fields$1 = [
	"id",
	"name",
	"email",
	"dob",
	"major"
];
var blank = {
	id: "",
	name: "",
	email: "",
	dob: "",
	major: ""
};
var emptyStudent = () => ({ ...blank });
function utcToday() {
	return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
}
function isDateOnly(value) {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
	if (!match) return false;
	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
	return month >= 1 && month <= 12 && day >= 1 && day <= [
		31,
		leap ? 29 : 28,
		31,
		30,
		31,
		30,
		31,
		31,
		30,
		31,
		30,
		31
	][month - 1];
}
function validateStudent(value, students = [], originalId = null) {
	const errors = {};
	const student = Object.fromEntries(fields$1.map((key) => [key, typeof value[key] === "string" ? value[key].trim() : ""]));
	student.email = student.email.toLowerCase();
	const checkedFields = originalId ? fields$1.filter((key) => key !== "id") : fields$1;
	for (const key of checkedFields) if (typeof value[key] !== "string") errors[key] = "Enter this value as text.";
	else if (!student[key]) errors[key] = `${key === "dob" ? "Date of birth" : key === "id" ? "Student ID" : key[0].toUpperCase() + key.slice(1)} is required.`;
	if (!originalId && student.id && !/^[A-Za-z0-9-]+$/.test(student.id)) errors.id = "Use only ASCII letters, numbers, and hyphens.";
	else if (!originalId && student.id && students.some((item) => item.id === student.id)) errors.id = "This student ID already exists.";
	if (student.name && student.name.length < 2) errors.name = "Name must contain at least 2 characters.";
	if (student.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.email)) errors.email = "Enter a valid email address.";
	else if (student.email && students.some((item) => item.email.toLowerCase() === student.email && item.id !== originalId)) errors.email = "This email is already registered.";
	if (student.dob && (!isDateOnly(student.dob) || student.dob > utcToday())) errors.dob = "Use a real YYYY-MM-DD date no later than today (UTC).";
	return {
		student,
		fields: errors
	};
}
function validateStudentUpdate(value, students = [], originalId) {
	const { student, fields } = validateStudent({
		...value,
		id: originalId
	}, students, originalId);
	delete fields.id;
	return {
		student,
		fields
	};
}
// client/src/components/StudentForm.jsx
var fields = [
	[
		"id",
		"Student ID",
		"text"
	],
	[
		"name",
		"Full name",
		"text"
	],
	[
		"email",
		"Email address",
		"email"
	],
	[
		"dob",
		"Date of birth",
		"date"
	],
	[
		"major",
		"Major",
		"text"
	]
];
function StudentForm({ value, errors, isEditing, busy, onChange, onSubmit, onCancel }) {
	return /* @__PURE__ */ jsxs("form", {
		className: "student-form",
		onSubmit,
		noValidate: true,
		children: [/* @__PURE__ */ jsx("div", {
			className: "form-grid",
			children: fields.map(([key, label, type]) => /* @__PURE__ */ jsxs("label", {
				className: "field",
				children: [
					/* @__PURE__ */ jsx("span", { children: label }),
					/* @__PURE__ */ jsx("input", {
						type,
						value: value[key],
						readOnly: isEditing && key === "id",
						disabled: busy,
						onChange: (event) => onChange(key, event.target.value),
						"aria-invalid": Boolean(errors[key]),
						"aria-describedby": errors[key] ? `${key}-error` : void 0,
						required: !isEditing || key !== "id"
					}),
					errors[key] && /* @__PURE__ */ jsx("small", {
						id: `${key}-error`,
						role: "alert",
						children: errors[key]
					})
				]
			}, key))
		}), /* @__PURE__ */ jsxs("div", {
			className: "form-actions",
			children: [/* @__PURE__ */ jsx("button", {
				className: "button button-primary",
				disabled: busy,
				children: busy ? "Saving…" : isEditing ? "Save changes" : "Add student"
			}), /* @__PURE__ */ jsx("button", {
				type: "button",
				className: "button button-quiet",
				onClick: onCancel,
				disabled: busy,
				children: "Cancel"
			})]
		})]
	});
}
// client/src/components/TeamBoard.jsx
var palettes$1 = [
	"coral",
	"violet",
	"blue",
	"mint",
	"amber"
];
function initials(name) {
	return name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
}
function TeamBoard({ teams, students, locked, swapping, animating, outdated, shuffleNames, onMove, onLock, onSwap }) {
	const byId = new Map(students.map((student) => [student.id, student]));
	return /* @__PURE__ */ jsx(LayoutGroup, { children: /* @__PURE__ */ jsx("div", {
		className: `team-grid ${animating ? "is-dealing" : ""}`,
		children: teams.map((team, index) => /* @__PURE__ */ jsxs(motion.article, {
			layout: true,
			className: `team-card team-${palettes$1[index % palettes$1.length]} ${!animating && !outdated ? "team-complete" : ""}`,
			style: { "--deal-delay": `${Math.min(index * 75, 375)}ms` },
			children: [/* @__PURE__ */ jsxs("header", { children: [
				/* @__PURE__ */ jsx("span", { className: "team-color-dot" }),
				/* @__PURE__ */ jsxs("h3", { children: ["Team ", String(index + 1).padStart(2, "0")] }),
				/* @__PURE__ */ jsxs("span", {
					className: "member-count",
					children: [
						team.length,
						" ",
						team.length === 1 ? "member" : "members"
					]
				})
			] }), /* @__PURE__ */ jsxs("div", {
				className: "team-members",
				onDragOver: (event) => event.preventDefault(),
				onDrop: (event) => {
					event.preventDefault();
					const id = event.dataTransfer.getData("text/student-id");
					if (id) onMove(id, index, event.target.closest(".member-card")?.dataset.studentId);
				},
				children: [/* @__PURE__ */ jsx(AnimatePresence, {
					mode: "popLayout",
					children: team.map((id) => {
						const student = byId.get(id);
						if (!student) return null;
						const isLocked = locked.has(id);
						const shownName = animating ? shuffleNames[id] || student.name : student.name;
						return /* @__PURE__ */ jsxs(motion.article, {
							layoutId: `member-${id}`,
							layout: true,
							initial: {
								opacity: 0,
								scale: .9,
								y: 9
							},
							animate: {
								opacity: 1,
								scale: 1,
								y: 0
							},
							exit: {
								opacity: 0,
								scale: .92
							},
							transition: {
								type: "spring",
								stiffness: 430,
								damping: 34
							},
							className: `member-card ${isLocked ? "is-locked" : ""} ${swapping === id ? "is-selected" : ""} ${animating ? "is-shuffling" : ""}`,
							"data-student-id": id,
							draggable: !animating && !isLocked,
							onDragStart: (event) => {
								event.dataTransfer.effectAllowed = "move";
								event.dataTransfer.setData("text/student-id", id);
								event.currentTarget.classList.add("is-dragging");
							},
							onDragEnd: (event) => event.currentTarget.classList.remove("is-dragging"),
							children: [
								/* @__PURE__ */ jsx("span", {
									className: `table-avatar ${palettes$1[student.name.charCodeAt(0) % palettes$1.length]}`,
									children: initials(student.name)
								}),
								/* @__PURE__ */ jsxs("span", {
									className: "member-info",
									children: [/* @__PURE__ */ jsx(AnimatePresence, {
										mode: "popLayout",
										children: /* @__PURE__ */ jsx(motion.b, {
											initial: {
												opacity: 0,
												y: 7,
												filter: "blur(3px)"
											},
											animate: {
												opacity: 1,
												y: 0,
												filter: "blur(0px)"
											},
											exit: {
												opacity: 0,
												y: -7,
												filter: "blur(3px)"
											},
											transition: { duration: .11 },
											children: shownName
										}, shownName)
									}), /* @__PURE__ */ jsx("small", { children: student.major })]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "member-actions",
									children: [/* @__PURE__ */ jsx("button", {
										className: isLocked ? "icon-action lock-active" : "icon-action",
										"aria-label": `${isLocked ? "Unlock" : "Lock"} ${student.name} in this team`,
										title: isLocked ? "Unlock student" : "Keep student in this team",
										disabled: animating || Boolean(swapping),
										onClick: () => onLock(id),
										children: isLocked ? "◆" : "◇"
									}), /* @__PURE__ */ jsx("button", {
										className: swapping === id ? "icon-action swap-active" : "icon-action",
										"aria-label": `Choose ${student.name} for a swap`,
										title: isLocked ? "Unlock before swapping" : swapping ? `Swap with ${student.name}` : "Select to swap teams",
										disabled: animating || isLocked,
										onClick: () => onSwap(id),
										children: swapping === id ? "✓" : "⇄"
									})]
								})
							]
						}, id);
					})
				}), /* @__PURE__ */ jsx("div", {
					className: "team-drop-area",
					children: "Drop here to move"
				})]
			})]
		}, index))
	}) });
}
// client/src/hooks/usePath.js
function normalizePath(pathname) {
	const path = pathname.replace(/\/+$/, "") || "/";
	if (path === "/") return "/";
	if (path === "/students") return "/students";
	if (path === "/team" || path === "/teams") return "/team";
	return "/";
}
function usePath(initialPath = "/") {
	const [path, setPath] = useState(() => typeof window === "undefined" ? normalizePath(initialPath) : normalizePath(window.location.pathname));
	useEffect(() => {
		const onPopState = () => setPath(normalizePath(window.location.pathname));
		window.addEventListener("popstate", onPopState);
		return () => window.removeEventListener("popstate", onPopState);
	}, []);
	const navigate = (nextPath) => {
		const normalized = normalizePath(nextPath);
		if (window.location.pathname !== normalized) window.history.pushState({}, "", normalized);
		setPath(normalized);
		window.scrollTo({
			top: 0,
			behavior: "instant"
		});
	};
	return [path, navigate];
}
// client/src/App.jsx
var palettes = [
	"coral",
	"violet",
	"blue",
	"mint",
	"amber"
];
var shuffle = (items) => {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[result[i], result[j]] = [result[j], result[i]];
	}
	return result;
};
function makeTeams(students, size, mode, previous, locked) {
	const count = Math.ceil(students.length / size);
	const teams = Array.from({ length: count }, () => []);
	const byId = new Map(students.map((student) => [student.id, student]));
	const fixed = teams.map(() => []);
	const assigned = /* @__PURE__ */ new Set();
	(previous ? previous.flatMap((team, index) => team.filter((id) => locked.has(id) && byId.has(id)).map((id) => ({
		id,
		index
	}))) : []).forEach(({ id, index }) => {
		if (index < count && fixed[index].length < size) {
			fixed[index].push(id);
			assigned.add(id);
		}
	});
	fixed.forEach((team, index) => {
		teams[index] = [...team];
	});
	let incoming = students.filter((student) => !assigned.has(student.id));
	incoming = mode === "Random" ? shuffle(incoming) : shuffle(incoming).sort((a, b) => a.major.localeCompare(b.major));
	for (const student of incoming) {
		const available = teams.map((team, index) => ({
			team,
			index
		})).filter(({ team }) => team.length < size);
		const minSize = Math.min(...available.map(({ team }) => team.length));
		const balanced = available.filter(({ team }) => team.length === minSize);
		const candidates = mode === "Mix majors" ? balanced.map((entry) => ({
			...entry,
			matching: entry.team.filter((id) => byId.get(id)?.major === student.major).length
		})) : balanced;
		const fewest = Math.min(...candidates.map((entry) => entry.matching || 0));
		teams[shuffle(candidates.filter((entry) => (entry.matching || 0) === fewest))[0].index].push(student.id);
	}
	return teams;
}
function App({ initialPath = "/", initialStudents = [] } = {}) {
	const [path, navigate] = usePath(initialPath);
	const view = path === "/" ? "landing" : "workspace";
	const [darkMode, setDarkMode] = useState(false);
	const tab = path === "/team" ? "teams" : "students";
	const [studentMap, setStudentMap] = useState(() => Object.fromEntries(initialStudents.map((student) => [student.id, student])));
	const [loading, setLoading] = useState(false);
	const [loaded, setLoaded] = useState(initialStudents.length > 0);
	const [apiError, setApiError] = useState("");
	const [notice, setNotice] = useState("");
	const [query, setQuery] = useState("");
	const [studentPage, setStudentPage] = useState(1);
	const [major, setMajor] = useState("");
	const [sort, setSort] = useState({
		key: "name",
		direction: 1
	});
	const [form, setForm] = useState(null);
	const [errors, setErrors] = useState({});
	const [saving, setSaving] = useState(false);
	const [pendingIds, setPendingIds] = useState(/* @__PURE__ */ new Set());
	const [teamMajor, setTeamMajor] = useState("");
	const [eligible, setEligible] = useState(/* @__PURE__ */ new Set());
	const [teamSize, setTeamSize] = useState(4);
	const [mode, setMode] = useState("Random");
	const [teams, setTeams] = useState(null);
	const [locked, setLocked] = useState(/* @__PURE__ */ new Set());
	const [outdated, setOutdated] = useState(false);
	const [animating, setAnimating] = useState(false);
	const [shuffleNames, setShuffleNames] = useState({});
	const [swapping, setSwapping] = useState(null);
	const [highlightId, setHighlightId] = useState(null);
	const rowRefs = useRef(/* @__PURE__ */ new Map());
	const dialogRef = useRef(null);
	const teamTimer = useRef(null);
	const nameTimer = useRef(null);
	const reducedMotion = useRef(false);
	const students = useMemo(() => Object.values(studentMap), [studentMap]);
	const majors = useMemo(() => [...new Set(students.map((student) => student.major))].sort(), [students]);
	const eligibleStudents = useMemo(() => students.filter((student) => eligible.has(student.id)), [students, eligible]);
	const visibleStudents = useMemo(() => students.filter((student) => (!major || student.major === major) && [
		"id",
		"name",
		"email"
	].some((key) => student[key].toLowerCase().includes(query.trim().toLowerCase()))).sort((a, b) => a[sort.key].localeCompare(b[sort.key]) * sort.direction), [
		students,
		major,
		query,
		sort
	]);
	const pageCount = Math.max(1, Math.ceil(visibleStudents.length / 10));
	const currentPage = Math.min(studentPage, pageCount);
	const pageStudents = visibleStudents.slice((currentPage - 1) * 10, currentPage * 10);
	useEffect(() => {
		reducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		setDarkMode(localStorage.getItem("cohort-theme") === "dark");
	}, []);
	useEffect(() => {
		if (view !== "landing" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const landing = document.querySelector(".landing");
		let frame = 0;
		const update = () => {
			frame = 0;
			landing?.style.setProperty("--scroll-shift", `${Math.min(window.scrollY, 700) * .12}px`);
		};
		const onScroll = () => {
			if (!frame) frame = window.requestAnimationFrame(update);
		};
		window.addEventListener("scroll", onScroll, { passive: true });
		update();
		return () => {
			window.removeEventListener("scroll", onScroll);
			window.cancelAnimationFrame(frame);
		};
	}, [view]);
	useEffect(() => {
		document.documentElement.dataset.theme = darkMode ? "dark" : "light";
		localStorage.setItem("cohort-theme", darkMode ? "dark" : "light");
	}, [darkMode]);
	useEffect(() => () => {
		window.clearTimeout(teamTimer.current);
		window.clearInterval(nameTimer.current);
	}, []);
	useEffect(() => {
		const handle = (event) => {
			if (event.key === "Escape" && swapping) setSwapping(null);
		};
		window.addEventListener("keydown", handle);
		return () => window.removeEventListener("keydown", handle);
	}, [swapping]);
	useEffect(() => {
		if (form && dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
	}, [form]);
	useEffect(() => {
		if (!highlightId) return;
		rowRefs.current.get(highlightId)?.scrollIntoView({
			behavior: reducedMotion.current ? "auto" : "smooth",
			block: "center"
		});
		const timeout = window.setTimeout(() => setHighlightId(null), 2600);
		return () => window.clearTimeout(timeout);
	}, [
		highlightId,
		students,
		path
	]);
	const load = async () => {
		setLoading(true);
		setApiError("");
		try {
			const records = await studentApi.list();
			setStudentMap(Object.fromEntries(records.map((student) => [student.id, student])));
			setEligible(new Set(records.map((student) => student.id)));
			setLoaded(true);
		} catch (error) {
			setApiError(error.message);
		} finally {
			setLoading(false);
		}
	};
	const enterWorkspace = () => {
		navigate("/students");
		if (!loaded && !loading) load();
	};
	useEffect(() => {
		if (view === "workspace" && !loaded && !loading) load();
	}, [
		view,
		loaded,
		loading
	]);
	useEffect(() => {
		if (!teams) return;
		setTeams((current) => current?.map((team) => team.filter((id) => Boolean(studentMap[id]))) || null);
		setLocked((current) => new Set([...current].filter((id) => Boolean(studentMap[id]))));
		setEligible((current) => new Set([...current].filter((id) => Boolean(studentMap[id]))));
	}, [studentMap]);
	const startForm = (student = null) => {
		setForm(student ? {
			...student,
			_originalId: student.id
		} : emptyStudent());
		setErrors({});
		setApiError("");
		setNotice("");
	};
	const closeForm = () => {
		if (dialogRef.current?.open) dialogRef.current.close();
		setForm(null);
		setErrors({});
	};
	const updateField = (key, value) => {
		setForm((current) => ({
			...current,
			[key]: value
		}));
		setErrors((current) => {
			if (!(key in current)) return current;
			const next = { ...current };
			delete next[key];
			return next;
		});
		setApiError("");
	};
	const save = async (event) => {
		event.preventDefault();
		const originalId = form._originalId;
		const { student, fields } = originalId ? validateStudentUpdate(form, students, originalId) : validateStudent(form, students);
		setErrors(fields);
		if (Object.keys(fields).length) return;
		setSaving(true);
		setApiError("");
		try {
			const saved = originalId ? await studentApi.update(originalId, {
				name: student.name,
				email: student.email,
				dob: student.dob,
				major: student.major
			}) : await studentApi.create(student);
			setStudentMap((current) => ({
				...current,
				[saved.id]: saved
			}));
			if (!originalId) {
				setEligible((current) => new Set(current).add(saved.id));
				setQuery("");
				setMajor("");
				setSort({
					key: "name",
					direction: 1
				});
				setStudentPage(Math.floor([...students, saved].sort((a, b) => a.name.localeCompare(b.name)).findIndex((item) => item.id === saved.id) / 10) + 1);
				navigate("/students");
				setHighlightId(saved.id);
			} else if (studentMap[originalId]?.major !== saved.major && teams?.some((team) => team.includes(originalId))) setOutdated(true);
			closeForm();
			setNotice(originalId ? "Student updated." : "Student added.");
		} catch (error) {
			setErrors(error.fields || {});
			setApiError(error.message);
		} finally {
			setSaving(false);
		}
	};
	const remove = async (student) => {
		if (!window.confirm(`Delete ${student.name} (${student.id})? This also removes them from team assignments.`)) return;
		setPendingIds((ids) => new Set(ids).add(student.id));
		setApiError("");
		try {
			await studentApi.remove(student.id);
			setStudentMap((current) => {
				const next = { ...current };
				delete next[student.id];
				return next;
			});
			setNotice(`${student.name} was deleted.`);
		} catch (error) {
			setApiError(error.message);
		} finally {
			setPendingIds((ids) => {
				const next = new Set(ids);
				next.delete(student.id);
				return next;
			});
		}
	};
	const toggleSort = (key) => {
		setStudentPage(1);
		setSort((current) => current.key === key ? {
			key,
			direction: -current.direction
		} : {
			key,
			direction: 1
		});
	};
	const toggleEligible = (id) => {
		setEligible((current) => {
			const next = new Set(current);
			next.has(id) ? next.delete(id) : next.add(id);
			return next;
		});
		setOutdated(true);
	};
	const selectedValid = eligibleStudents.length > 0 && Number.isInteger(teamSize) && teamSize >= 2 && teamSize <= 12;
	const regenerate = () => {
		if (!selectedValid || animating) return;
		const next = makeTeams(eligibleStudents, teamSize, mode, teams, locked);
		setAnimating(true);
		setOutdated(false);
		setSwapping(null);
		if (teams && !reducedMotion.current) {
			let tick = 0;
			const pool = shuffle(eligibleStudents);
			nameTimer.current = window.setInterval(() => {
				tick += 1;
				setShuffleNames(Object.fromEntries(pool.map((student, index) => [student.id, pool[(index + tick) % pool.length]?.name || student.name])));
			}, 72);
		}
		if (reducedMotion.current) {
			setTeams(next);
			setLocked(/* @__PURE__ */ new Set());
			setAnimating(false);
			return;
		}
		teamTimer.current = window.setTimeout(() => {
			window.clearInterval(nameTimer.current);
			setShuffleNames({});
			setTeams(next);
			setLocked(/* @__PURE__ */ new Set());
			setAnimating(false);
		}, Math.min(1250, 620 + eligibleStudents.length * 38));
	};
	const resetTeams = () => {
		if (!animating) {
			setTeams(null);
			setLocked(/* @__PURE__ */ new Set());
			setOutdated(false);
			setSwapping(null);
		}
	};
	const toggleLock = (id) => setLocked((current) => {
		const next = new Set(current);
		next.has(id) ? next.delete(id) : next.add(id);
		return next;
	});
	const swapWith = (id) => {
		if (!swapping) {
			setSwapping(id);
			return;
		}
		if (swapping === id) {
			setSwapping(null);
			return;
		}
		if (locked.has(swapping) || locked.has(id)) {
			setSwapping(null);
			return;
		}
		const next = teams.map((team) => [...team]);
		const a = next.findIndex((team) => team.includes(swapping));
		const b = next.findIndex((team) => team.includes(id));
		if (a >= 0 && b >= 0 && a !== b) {
			next[a][next[a].indexOf(swapping)] = id;
			next[b][next[b].indexOf(id)] = swapping;
			setTeams(next);
		}
		setSwapping(null);
	};
	const moveStudent = (id, targetTeam, targetId) => {
		if (animating || locked.has(id) || !teams) return;
		const sourceTeam = teams.findIndex((team) => team.includes(id));
		if (sourceTeam < 0 || sourceTeam === targetTeam || targetTeam < 0 || targetTeam >= teams.length) return;
		const next = teams.map((team) => [...team]);
		const sourceIndex = next[sourceTeam].indexOf(id);
		const [moving] = next[sourceTeam].splice(sourceIndex, 1);
		const targetIndex = targetId ? next[targetTeam].indexOf(targetId) : -1;
		const occupant = targetIndex >= 0 ? next[targetTeam][targetIndex] : null;
		if (occupant && locked.has(occupant)) return;
		if (occupant) {
			const targetIndex = next[targetTeam].indexOf(occupant);
			next[targetTeam][targetIndex] = moving;
			next[sourceTeam].splice(Math.min(sourceIndex, next[sourceTeam].length), 0, occupant);
		} else next[targetTeam].push(moving);
		setTeams(next);
	};
	const themeButton = /* @__PURE__ */ jsxs("button", {
		className: "theme-toggle",
		onClick: () => setDarkMode((value) => !value),
		"aria-label": `Switch to ${darkMode ? "light" : "dark"} mode`,
		title: `Switch to ${darkMode ? "light" : "dark"} mode`,
		children: [/* @__PURE__ */ jsx("span", { children: darkMode ? "☼" : "☾" }), /* @__PURE__ */ jsx("small", { children: darkMode ? "Light" : "Dark" })]
	});
	if (view === "landing") return /* @__PURE__ */ jsxs("main", {
		className: "landing",
		children: [
			/* @__PURE__ */ jsxs("header", {
				className: "landing-nav",
				children: [
					/* @__PURE__ */ jsxs("a", {
						className: "brand",
						href: "#top",
						onClick: (event) => event.preventDefault(),
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "brand-mark",
								children: "◎"
							}),
							" cohort",
							/* @__PURE__ */ jsx("span", {
								className: "brand-dot",
								children: "."
							})
						]
					}),
					themeButton,
					/* @__PURE__ */ jsxs("button", {
						className: "button button-dark",
						onClick: enterWorkspace,
						children: ["Open workspace ", /* @__PURE__ */ jsx("span", { children: "↗" })]
					})
				]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "hero",
				id: "top",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "hero-copy",
					children: [
						/* @__PURE__ */ jsxs("h1", { children: [
							"Good teams",
							/* @__PURE__ */ jsx("br", {}),
							"start with ",
							/* @__PURE__ */ jsxs("em", { children: [
								"knowing",
								/* @__PURE__ */ jsx("br", {}),
								"your people."
							] })
						] }),
						/* @__PURE__ */ jsx("p", { children: "Keep student records tidy, then bring the right mix of people together. One calm workspace for the whole class." }),
						/* @__PURE__ */ jsxs("button", {
							className: "button button-dark button-large",
							onClick: enterWorkspace,
							children: ["Open your workspace ", /* @__PURE__ */ jsx("span", { children: "→" })]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "hero-proof",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "avatar-stack",
								children: [
									/* @__PURE__ */ jsx("i", { children: "JM" }),
									/* @__PURE__ */ jsx("i", { children: "AK" }),
									/* @__PURE__ */ jsx("i", { children: "LT" }),
									/* @__PURE__ */ jsx("i", { children: "+12" })
								]
							}), /* @__PURE__ */ jsx("span", { children: "Thoughtful teams, made simple" })]
						})
					]
				}), /* @__PURE__ */ jsxs("div", {
					className: "hero-art",
					"aria-label": "Illustration of student cards assembling into teams",
					children: [
						/* @__PURE__ */ jsx("div", { className: "art-orbit orbit-one" }),
						/* @__PURE__ */ jsx("div", { className: "art-orbit orbit-two" }),
						/* @__PURE__ */ jsxs("div", {
							className: "art-center",
							children: [/* @__PURE__ */ jsx("span", { children: "✳" }), /* @__PURE__ */ jsxs("small", { children: [
								"BETTER",
								/* @__PURE__ */ jsx("br", {}),
								"TOGETHER"
							] })]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "float-card card-one",
							children: [
								/* @__PURE__ */ jsx("span", {
									className: "mini-avatar coral-bg",
									children: "MC"
								}),
								/* @__PURE__ */ jsx("b", { children: "Maya Chen" }),
								/* @__PURE__ */ jsx("small", { children: "Computer Science" })
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "float-card card-two",
							children: [
								/* @__PURE__ */ jsx("span", {
									className: "mini-avatar violet-bg",
									children: "JL"
								}),
								/* @__PURE__ */ jsx("b", { children: "Jordan Lee" }),
								/* @__PURE__ */ jsx("small", { children: "Design Systems" })
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "float-card card-three",
							children: [
								/* @__PURE__ */ jsx("span", {
									className: "mini-avatar yellow-bg",
									children: "AS"
								}),
								/* @__PURE__ */ jsx("b", { children: "Alex Smith" }),
								/* @__PURE__ */ jsx("small", { children: "Data Science" })
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "team-chip chip-one",
							children: [
								/* @__PURE__ */ jsx("i", {}),
								" TEAM 01 ",
								/* @__PURE__ */ jsx("span", { children: "4" })
							]
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "team-chip chip-two",
							children: [
								/* @__PURE__ */ jsx("i", {}),
								" TEAM 02 ",
								/* @__PURE__ */ jsx("span", { children: "4" })
							]
						}),
						/* @__PURE__ */ jsx("div", {
							className: "spark spark-one",
							children: "✳"
						}),
						/* @__PURE__ */ jsx("div", {
							className: "spark spark-two",
							children: "✦"
						}),
						/* @__PURE__ */ jsx("span", {
							className: "art-caption",
							children: "A good mix is closer than you think."
						})
					]
				})]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "features",
				children: [
					/* @__PURE__ */ jsx("div", {
						className: "feature-intro",
						children: /* @__PURE__ */ jsxs("h2", { children: [
							"Less admin.",
							/* @__PURE__ */ jsx("br", {}),
							/* @__PURE__ */ jsx("em", { children: "More momentum." })
						] })
					}),
					/* @__PURE__ */ jsxs("article", {
						className: "feature-card",
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "feature-icon icon-lilac",
								children: "▤"
							}),
							/* @__PURE__ */ jsx("span", {
								className: "feature-number",
								children: "01 / RECORDS"
							}),
							/* @__PURE__ */ jsx("h3", { children: "Know your cohort" }),
							/* @__PURE__ */ jsx("p", { children: "Find and update student details quickly. Every record stays consistent and easy to search." })
						]
					}),
					/* @__PURE__ */ jsxs("article", {
						className: "feature-card",
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "feature-icon icon-peach",
								children: "✓"
							}),
							/* @__PURE__ */ jsx("span", {
								className: "feature-number",
								children: "02 / VALIDATION"
							}),
							/* @__PURE__ */ jsx("h3", { children: "Get it right early" }),
							/* @__PURE__ */ jsx("p", { children: "Helpful checks catch missing details and duplicates while you work." })
						]
					}),
					/* @__PURE__ */ jsxs("article", {
						className: "feature-card",
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "feature-icon icon-mint",
								children: "✳"
							}),
							/* @__PURE__ */ jsx("span", {
								className: "feature-number",
								children: "03 / TEAMS"
							}),
							/* @__PURE__ */ jsx("h3", { children: "Make room for mix" }),
							/* @__PURE__ */ jsx("p", { children: "Build balanced groups in a moment, with a little more variety in every room." })
						]
					})
				]
			}),
			/* @__PURE__ */ jsxs("footer", {
				className: "landing-footer",
				children: [
					/* @__PURE__ */ jsxs("a", {
						className: "brand",
						href: "#top",
						onClick: (event) => event.preventDefault(),
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "brand-mark",
								children: "◎"
							}),
							" cohort",
							/* @__PURE__ */ jsx("span", {
								className: "brand-dot",
								children: "."
							})
						]
					}),
					/* @__PURE__ */ jsx("span", { children: "Made for the people who make a class." }),
					/* @__PURE__ */ jsx("button", {
						onClick: enterWorkspace,
						children: "Go to workspace ↗"
					})
				]
			})
		]
	});
	return /* @__PURE__ */ jsxs("main", {
		className: "workspace-app",
		children: [
			/* @__PURE__ */ jsxs("header", {
				className: "workspace-nav",
				children: [
					/* @__PURE__ */ jsxs("button", {
						className: "brand",
						onClick: () => navigate("/"),
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "brand-mark",
								children: "◎"
							}),
							" cohort",
							/* @__PURE__ */ jsx("span", {
								className: "brand-dot",
								children: "."
							})
						]
					}),
					/* @__PURE__ */ jsxs("nav", {
						"aria-label": "Workspace views",
						children: [/* @__PURE__ */ jsx("button", {
							className: tab === "students" ? "nav-tab active" : "nav-tab",
							onClick: () => navigate("/students"),
							children: "Students"
						}), /* @__PURE__ */ jsx("button", {
							className: tab === "teams" ? "nav-tab active" : "nav-tab",
							onClick: () => navigate("/team"),
							children: "Team builder"
						})]
					}),
					themeButton,
					/* @__PURE__ */ jsx("button", {
						className: "workspace-back",
						onClick: () => navigate("/"),
						children: "← Home"
					})
				]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "workspace-content",
				children: [
					notice && /* @__PURE__ */ jsx("p", {
						className: "notice success",
						role: "status",
						children: notice
					}),
					apiError && /* @__PURE__ */ jsxs("p", {
						className: "notice error",
						role: "alert",
						children: [
							apiError,
							" ",
							/* @__PURE__ */ jsx("button", {
								onClick: load,
								children: "Retry"
							})
						]
					}),
					tab === "students" ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs("div", {
						className: "workspace-title",
						children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsxs("h1", { children: ["Students ", /* @__PURE__ */ jsx("span", {
							className: "count-pill",
							children: students.length
						})] }), /* @__PURE__ */ jsx("p", { children: "Keep the details that help your cohort work better together." })] }), /* @__PURE__ */ jsx("button", {
							className: "button button-dark",
							onClick: () => startForm(),
							children: "＋ Add student"
						})]
					}), /* @__PURE__ */ jsxs("section", {
						className: "panel student-panel",
						children: [
							/* @__PURE__ */ jsxs("div", {
								className: "toolbar",
								children: [
									/* @__PURE__ */ jsxs("label", {
										className: "search-box",
										children: [
											/* @__PURE__ */ jsx("span", { children: "⌕" }),
											/* @__PURE__ */ jsx("input", {
												"aria-label": "Search students by ID, name, or email",
												placeholder: "Search ID, name, or email",
												value: query,
												onChange: (event) => {
													setQuery(event.target.value);
													setStudentPage(1);
												}
											}),
											query && /* @__PURE__ */ jsx("button", {
												onClick: () => {
													setQuery("");
													setStudentPage(1);
												},
												"aria-label": "Clear search",
												children: "×"
											})
										]
									}),
									/* @__PURE__ */ jsxs("label", {
										className: "select-box",
										children: [/* @__PURE__ */ jsx("span", { children: "Major" }), /* @__PURE__ */ jsxs("select", {
											value: major,
											onChange: (event) => {
												setMajor(event.target.value);
												setStudentPage(1);
											},
											children: [/* @__PURE__ */ jsx("option", {
												value: "",
												children: "All majors"
											}), majors.map((item) => /* @__PURE__ */ jsx("option", { children: item }, item))]
										})]
									}),
									/* @__PURE__ */ jsxs("span", {
										className: "showing-count",
										children: [visibleStudents.length, " showing"]
									})
								]
							}),
							loading ? /* @__PURE__ */ jsxs("div", {
								className: "state",
								children: [/* @__PURE__ */ jsx("span", { className: "loader" }), " Loading student records…"]
							}) : !students.length ? /* @__PURE__ */ jsxs("div", {
								className: "state",
								children: [
									/* @__PURE__ */ jsx("span", {
										className: "state-icon",
										children: "◌"
									}),
									/* @__PURE__ */ jsx("h2", { children: "Your cohort starts here" }),
									/* @__PURE__ */ jsx("p", { children: "Add your first student to get started." }),
									/* @__PURE__ */ jsx("button", {
										className: "button button-dark",
										onClick: () => startForm(),
										children: "Add a student"
									})
								]
							}) : !visibleStudents.length ? /* @__PURE__ */ jsxs("div", {
								className: "state",
								children: [
									/* @__PURE__ */ jsx("span", {
										className: "state-icon",
										children: "⌕"
									}),
									/* @__PURE__ */ jsx("h2", { children: "No students match" }),
									/* @__PURE__ */ jsx("p", { children: "Try another search or clear the major filter." }),
									/* @__PURE__ */ jsx("button", {
										className: "button button-light",
										onClick: () => {
											setQuery("");
											setMajor("");
											setStudentPage(1);
										},
										children: "Clear filters"
									})
								]
							}) : /* @__PURE__ */ jsx("div", {
								className: "table-scroll",
								children: /* @__PURE__ */ jsxs("table", {
									className: "student-table",
									children: [/* @__PURE__ */ jsx("thead", { children: /* @__PURE__ */ jsxs("tr", { children: [[
										["id", "ID"],
										["name", "STUDENT"],
										["email", "EMAIL"],
										["dob", "DATE OF BIRTH"],
										["major", "MAJOR"]
									].map(([key, label]) => /* @__PURE__ */ jsx("th", { children: /* @__PURE__ */ jsxs("button", {
										onClick: () => toggleSort(key),
										children: [label, /* @__PURE__ */ jsx("span", { children: sort.key === key ? sort.direction === 1 ? " ↑" : " ↓" : " ↕" })]
									}) }, key)), /* @__PURE__ */ jsx("th", { children: /* @__PURE__ */ jsx("span", {
										className: "sr-only",
										children: "Actions"
									}) })] }) }), /* @__PURE__ */ jsx("tbody", { children: pageStudents.map((student) => /* @__PURE__ */ jsxs("tr", {
										ref: (node) => node ? rowRefs.current.set(student.id, node) : rowRefs.current.delete(student.id),
										className: highlightId === student.id ? "record-highlight" : "",
										children: [
											/* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx("code", { children: student.id }) }),
											/* @__PURE__ */ jsxs("td", { children: [/* @__PURE__ */ jsx("span", {
												className: `table-avatar ${palettes[student.name.charCodeAt(0) % palettes.length]}`,
												children: student.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()
											}), /* @__PURE__ */ jsx("strong", { children: student.name })] }),
											/* @__PURE__ */ jsx("td", { children: student.email }),
											/* @__PURE__ */ jsxs("td", { children: [/* @__PURE__ */ jsx("span", {
												className: "mobile-field",
												children: "Date of birth "
											}), student.dob] }),
											/* @__PURE__ */ jsx("td", { children: /* @__PURE__ */ jsx("span", {
												className: "major-tag",
												children: student.major
											}) }),
											/* @__PURE__ */ jsxs("td", {
												className: "table-actions",
												children: [/* @__PURE__ */ jsx("button", {
													onClick: () => startForm(student),
													children: "Edit"
												}), /* @__PURE__ */ jsx("button", {
													className: "delete-link",
													disabled: pendingIds.has(student.id),
													onClick: () => remove(student),
													children: pendingIds.has(student.id) ? "Deleting…" : "Delete"
												})]
											})
										]
									}, student.id)) })]
								})
							}),
							!loading && visibleStudents.length > 0 && /* @__PURE__ */ jsxs("nav", {
								className: "pagination",
								"aria-label": "Student pages",
								children: [/* @__PURE__ */ jsxs("span", { children: [
									(currentPage - 1) * 10 + 1,
									" to ",
									Math.min(currentPage * 10, visibleStudents.length),
									" of ",
									visibleStudents.length,
									" students"
								] }), /* @__PURE__ */ jsxs("div", { children: [
									/* @__PURE__ */ jsx("button", {
										type: "button",
										disabled: currentPage === 1,
										onClick: () => setStudentPage(currentPage - 1),
										children: "Previous"
									}),
									/* @__PURE__ */ jsxs("span", {
										"aria-live": "polite",
										children: [
											"Page ",
											currentPage,
											" of ",
											pageCount
										]
									}),
									/* @__PURE__ */ jsx("button", {
										type: "button",
										disabled: currentPage === pageCount,
										onClick: () => setStudentPage(currentPage + 1),
										children: "Next"
									})
								] })]
							})
						]
					})] }) : /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("div", {
						className: "workspace-title team-title",
						children: /* @__PURE__ */ jsx("div", { children: /* @__PURE__ */ jsx("h1", { children: "Team builder" }) })
					}), /* @__PURE__ */ jsxs("div", {
						className: "team-layout",
						children: [/* @__PURE__ */ jsxs("aside", {
							className: "panel team-controls",
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "student-section",
									children: [
										/* @__PURE__ */ jsxs("div", {
											className: "control-label",
											children: [/* @__PURE__ */ jsx("span", { children: "Students" }), /* @__PURE__ */ jsxs("span", {
												className: "student-actions",
												children: [/* @__PURE__ */ jsxs("span", { children: [
													eligibleStudents.length,
													" of ",
													students.length
												] }), /* @__PURE__ */ jsx("button", {
													type: "button",
													disabled: animating || !students.length,
													onClick: () => {
														setEligible(eligibleStudents.length === students.length ? /* @__PURE__ */ new Set() : new Set(students.map((student) => student.id)));
														setOutdated(true);
													},
													children: eligibleStudents.length === students.length ? "Clear" : "Select all"
												})]
											})]
										}),
										/* @__PURE__ */ jsx("label", {
											className: "select-box full-select",
											children: /* @__PURE__ */ jsxs("select", {
												"aria-label": "Filter students by major",
												value: teamMajor,
												onChange: (event) => setTeamMajor(event.target.value),
												children: [/* @__PURE__ */ jsx("option", {
													value: "",
													children: "All majors"
												}), majors.map((item) => /* @__PURE__ */ jsx("option", { children: item }, item))]
											})
										}),
										/* @__PURE__ */ jsx("div", {
											className: "eligibility-list",
											"aria-label": "Choose eligible students",
											children: students.filter((student) => !teamMajor || student.major === teamMajor).map((student) => /* @__PURE__ */ jsxs("label", {
												className: "eligibility-row",
												children: [
													/* @__PURE__ */ jsx("input", {
														type: "checkbox",
														checked: eligible.has(student.id),
														onChange: () => toggleEligible(student.id),
														disabled: animating
													}),
													/* @__PURE__ */ jsx("span", {
														className: "table-avatar neutral-avatar",
														children: student.name.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()
													}),
													/* @__PURE__ */ jsxs("span", {
														className: "eligibility-name",
														children: [student.name, /* @__PURE__ */ jsx("small", { children: student.major })]
													})
												]
											}, student.id))
										})
									]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "size-section",
									children: [/* @__PURE__ */ jsxs("label", {
										className: "control-label",
										htmlFor: "team-size",
										children: ["Team size ", /* @__PURE__ */ jsx("span", { children: "2–12" })]
									}), /* @__PURE__ */ jsxs("div", {
										className: "stepper",
										children: [
											/* @__PURE__ */ jsx("button", {
												"aria-label": "Decrease team size",
												disabled: teamSize <= 2 || animating,
												onClick: () => {
													setTeamSize((n) => n - 1);
													setOutdated(true);
												},
												children: "−"
											}),
											/* @__PURE__ */ jsx("input", {
												id: "team-size",
												type: "number",
												min: "2",
												max: "12",
												value: teamSize,
												disabled: animating,
												onChange: (event) => {
													setTeamSize(Number(event.target.value));
													setOutdated(true);
												}
											}),
											/* @__PURE__ */ jsx("button", {
												"aria-label": "Increase team size",
												disabled: teamSize >= 12 || animating,
												onClick: () => {
													setTeamSize((n) => n + 1);
													setOutdated(true);
												},
												children: "＋"
											})
										]
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "style-section",
									children: [/* @__PURE__ */ jsx("div", {
										className: "control-label",
										id: "team-style-label",
										children: "Team style"
									}), /* @__PURE__ */ jsxs("div", {
										className: "mode-picker",
										role: "group",
										"aria-labelledby": "team-style-label",
										children: [/* @__PURE__ */ jsxs("button", {
											className: mode === "Random" ? "mode-option selected" : "mode-option",
											"aria-pressed": mode === "Random",
											onClick: () => {
												setMode("Random");
												if (teams) setOutdated(true);
											},
											disabled: animating,
											children: [
												/* @__PURE__ */ jsx("span", { children: "⤨" }),
												/* @__PURE__ */ jsx("b", { children: "Random" }),
												/* @__PURE__ */ jsx("small", { children: "Shake things up" })
											]
										}), /* @__PURE__ */ jsxs("button", {
											className: mode === "Mix majors" ? "mode-option selected" : "mode-option",
											"aria-pressed": mode === "Mix majors",
											onClick: () => {
												setMode("Mix majors");
												if (teams) setOutdated(true);
											},
											disabled: animating,
											children: [
												/* @__PURE__ */ jsx("span", { children: "✳" }),
												/* @__PURE__ */ jsx("b", { children: "Mix majors" }),
												/* @__PURE__ */ jsx("small", { children: "Different fields together" })
											]
										})]
									})]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "control-footer",
									children: [
										/* @__PURE__ */ jsx("button", {
											className: "button button-dark generate-button",
											disabled: !selectedValid || animating,
											onClick: regenerate,
											children: animating ? "Shuffling people…" : teams ? "↻  Reshuffle teams" : "✳  Build my teams"
										}),
										!selectedValid && /* @__PURE__ */ jsx("p", {
											className: "control-hint",
											children: eligibleStudents.length === 0 ? "Select at least one student to continue." : "Choose a team size from 2 to 12."
										}),
										teams && /* @__PURE__ */ jsx("button", {
											className: "reset-button",
											disabled: animating,
											onClick: resetTeams,
											children: "Reset assignments"
										})
									]
								})
							]
						}), /* @__PURE__ */ jsxs("section", {
							className: "panel team-stage",
							children: [
								teams && /* @__PURE__ */ jsx("div", {
									className: "stage-heading",
									children: /* @__PURE__ */ jsxs("h2", { children: [teams.length, " teams"] })
								}),
								outdated && teams && /* @__PURE__ */ jsxs("div", {
									className: "outdated-banner",
									role: "status",
									children: [
										/* @__PURE__ */ jsx("span", { children: "↻" }),
										/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("b", { children: "Your setup has changed" }), /* @__PURE__ */ jsx("small", { children: "Build teams again to reflect the latest student selection and settings. Regenerating clears all locks." })] }),
										/* @__PURE__ */ jsx("button", {
											onClick: regenerate,
											disabled: !selectedValid || animating,
											children: "Regenerate"
										})
									]
								}),
								!teams ? /* @__PURE__ */ jsxs("div", {
									className: "empty-stage",
									children: [
										/* @__PURE__ */ jsx("div", {
											className: "empty-orbit",
											"aria-hidden": "true",
											children: "*"
										}),
										/* @__PURE__ */ jsx("h3", { children: "Your teams will appear here" }),
										/* @__PURE__ */ jsx("p", { children: "Select students and build your teams." })
									]
								}) : /* @__PURE__ */ jsx(TeamBoard, {
									teams,
									students,
									locked,
									swapping,
									animating,
									outdated,
									shuffleNames,
									onMove: moveStudent,
									onLock: toggleLock,
									onSwap: swapWith
								}),
								teams && /* @__PURE__ */ jsxs("p", {
									className: "stage-footnote",
									children: [
										/* @__PURE__ */ jsx("span", { children: "◆" }),
										" Locked students stay in place during reshuffles. Drag an unlocked card to another team, or use ⇄ to swap with the keyboard. ",
										swapping ? "Choose a student in another team to swap, or press Escape to cancel." : ""
									]
								})
							]
						})]
					})] })
				]
			}),
			form && /* @__PURE__ */ jsxs("dialog", {
				className: "student-dialog",
				ref: dialogRef,
				onClose: () => {
					setForm(null);
					setErrors({});
				},
				onCancel: (event) => {
					event.preventDefault();
					closeForm();
				},
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "dialog-heading",
						children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("h2", { children: form._originalId ? "Edit student" : "Add student" }), /* @__PURE__ */ jsx("p", { children: "All fields are required." })] }), /* @__PURE__ */ jsx("button", {
							className: "dialog-close",
							type: "button",
							"aria-label": "Close dialog",
							onClick: closeForm,
							children: "×"
						})]
					}),
					apiError && /* @__PURE__ */ jsx("p", {
						className: "notice error dialog-error",
						role: "alert",
						children: apiError
					}),
					/* @__PURE__ */ jsx(StudentForm, {
						value: form,
						errors,
						isEditing: Boolean(form._originalId),
						busy: saving,
						onChange: updateField,
						onSubmit: save,
						onCancel: closeForm
					})
				]
			})
		]
	});
}
// client/src/entry-server.jsx
function render(url, students) {
	return renderToString(/* @__PURE__ */ jsx(App, {
		initialPath: url,
		initialStudents: students
	}));
}
export { render };
