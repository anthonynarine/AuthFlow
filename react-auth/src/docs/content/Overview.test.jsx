import "@testing-library/jest-dom";
import React from "react";
import fs from "fs";
import path from "path";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { DocsPage } from "../DocsPage";
import { DOC_GROUPS, DOC_PAGES, findDocPage } from "../manifest";
import { FEATURE_STATUS, STATUS_LABELS } from "../featureStatus";
import { GLOSSARY } from "./Glossary";

function renderDoc(slug) {
    return render(
        <MemoryRouter initialEntries={[`/docs/${slug}`]}>
            <Routes>
                <Route path="/docs/:slug" element={<DocsPage />} />
            </Routes>
        </MemoryRouter>
    );
}

async function settleDiagrams() {
    // eslint-disable-next-line testing-library/no-node-access -- diagram load state lives on an aria-hidden canvas
    await waitFor(() => expect(document.querySelector('[data-status="loading"]')).toBeNull());
}

// The badge and its note, read as separate words (jsdom has no innerText).
function statusText(node) {
    return Array.from(node.querySelectorAll(".doc-status, .doc-status-note"))
        .map((part) => part.textContent)
        .join(" ");
}

function statusCells(table, column) {
    return within(table)
        .getAllByRole("row")
        .slice(1)
        .map((row) => statusText(row.querySelectorAll("td, th")[column]));
}

beforeEach(() => {
    Element.prototype.scrollIntoView = jest.fn();
});

afterEach(() => {
    delete Element.prototype.scrollIntoView;
});

describe("navigation groups", () => {
    test("the sidebar shows each group in order, with its pages, and previous/next follows the same order", async () => {
        renderDoc("what-gait-is");
        const sidebar = screen.getByRole("navigation", { name: "Documentation" });
        for (const group of DOC_GROUPS) {
            const list = within(sidebar).getByRole("list", { name: group.title });
            expect(within(list).getAllByRole("link").map((link) => link.textContent)).toEqual(
                group.pages.map((page) => page.title)
            );
        }
        expect(DOC_GROUPS.map((group) => group.title)).toEqual([
            "Start here",
            "Concepts",
            "Guides",
            "For developers",
            "Security & trust",
            "Reference",
            "Help",
        ]);
        expect(DOC_PAGES.map((page) => page.slug).slice(0, 5)).toEqual([
            "what-gait-is",
            "how-it-works",
            "quickstart",
            "people-and-applications",
            "isolation",
        ]);
        const pager = screen.getByRole("navigation", { name: "Previous and next page" });
        expect(within(pager).getByRole("link", { name: /Next/ })).toHaveAttribute("href", "/docs/how-it-works");
    });
});

describe("What Gait is", () => {
    test("statuses map to the shared keys, with what a Pending item waits on", () => {
        renderDoc("what-gait-is");
        expect(statusCells(screen.getByRole("table", { name: "What it does" }), 2)).toEqual([
            "Live",
            "Live",
            "Live",
            "Live",
            "Live",
            "Live",
            "Early access",
            "In development",
            "In progress",
        ]);
        expect(screen.getByText(/Status as of 27 November 2026/)).toBeInTheDocument();
    });

    test("the status object drives the badge and the waiting note", () => {
        const original = FEATURE_STATUS.findingsScreen;
        FEATURE_STATUS.findingsScreen = "pending";
        try {
            renderDoc("what-gait-is");
            expect(statusCells(screen.getByRole("table", { name: "What it does" }), 2)[4]).toBe("Pending Findings screen");
        } finally {
            FEATURE_STATUS.findingsScreen = original;
        }
    });

    test("early access is its own status", () => {
        expect(STATUS_LABELS.earlyAccess).toBe("Early access");
        expect(FEATURE_STATUS.productSignIn).toBe("earlyAccess");
    });
});

describe("How it works", () => {
    test("renders the big picture and marks acting on findings as Live (F3)", async () => {
        renderDoc("how-it-works");
        expect(screen.getByText(/I sign in to the console and work in Lumen's workspace inside Gait/)).toBeInTheDocument();
        // The innermost list item holding the text (items come in document order).
        const teamActs = screen.getAllByRole("listitem").filter((item) => within(item).queryByText(/I act on findings\./));
        expect(statusText(teamActs[teamActs.length - 1])).toBe("Live");
        await settleDiagrams();
    });

    test("every box and every path in the lesson map is labeled", () => {
        renderDoc("how-it-works");
        const lesson = screen.getByRole("figure");
        for (const title of ["Me", "Lumen", "Lumen's users", "Workspace: Lumen"]) {
            expect(within(lesson).getAllByText(title).length).toBeGreaterThan(0);
        }
        for (const label of [
            "signs in to the console",
            "reports security checks",
            "signs in with Gait · Lumen decides access",
        ]) {
            expect(within(lesson).getByText(label)).toBeInTheDocument();
        }
        for (const path of ["Path 1", "Path 2", "Path 3"]) {
            expect(within(lesson).getByText(path)).toBeInTheDocument();
        }
        for (const item of ["applications", "keys", "findings"]) {
            expect(within(lesson).getByText(item)).toBeInTheDocument();
        }
    });

    test("the guided tour walks six steps, one path at a time", () => {
        renderDoc("how-it-works");
        const lesson = screen.getByRole("figure");
        const back = within(lesson).getByRole("button", { name: "Back" });
        const next = within(lesson).getByRole("button", { name: "Next" });
        expect(back).toBeDisabled();
        expect(within(lesson).getByText("Guided tour · step 1 of 6")).toBeInTheDocument();

        fireEvent.click(next);
        fireEvent.click(next);
        expect(within(lesson).getByText("Path 1 · I configure")).toBeInTheDocument();

        fireEvent.click(within(lesson).getByRole("button", { name: "Step 6: Recap" }));
        expect(within(lesson).getByText(/I configure\. Lumen will report\./)).toBeInTheDocument();
        expect(next).toBeDisabled();
    });

    test("explore explains a clicked box, and by role explains each role", () => {
        renderDoc("how-it-works");
        const lesson = screen.getByRole("figure");
        fireEvent.click(within(lesson).getByRole("button", { name: "Explore" }));
        fireEvent.click(within(lesson).getByRole("button", { name: /Production runtime/ }));
        expect(within(lesson).getByText(/A key can't sign in as a person, invite anyone or read anything/)).toBeInTheDocument();

        fireEvent.click(within(lesson).getByRole("button", { name: "By role" }));
        fireEvent.click(within(lesson).getByRole("button", { name: "End user" }));
        expect(within(lesson).getByText(/Lumen, not Gait, decides/)).toBeInTheDocument();
    });

    test("the lesson's early-access wording follows featureStatus.js", () => {
        const original = FEATURE_STATUS.productSignIn;
        try {
            const { unmount } = renderDoc("how-it-works");
            expect(within(screen.getByRole("figure")).getByText("Sign-in with Gait · early access")).toBeInTheDocument();
            unmount();

            FEATURE_STATUS.productSignIn = "live";
            renderDoc("how-it-works");
            const lesson = screen.getByRole("figure");
            expect(within(lesson).getByText("Sign-in with Gait")).toBeInTheDocument();
            fireEvent.click(within(lesson).getByRole("button", { name: "Step 5: Path 3 · Lumen's users sign in" }));
            expect(lesson.textContent).not.toMatch(/early access/i);
        } finally {
            FEATURE_STATUS.productSignIn = original;
        }
    });
});

describe("Quickstart", () => {
    test("eight steps with their statuses and detail links", () => {
        renderDoc("quickstart");
        const table = screen.getByRole("table", { name: "Quickstart checklist" });
        expect(statusCells(table, 2)).toEqual([
            "Live",
            "Live",
            "Live",
            "Live",
            "Live",
            "Live",
            "Live",
            "Live",
        ]);
        expect(within(table).getAllByRole("link")[6]).toHaveAttribute(
            "href",
            "/docs/connecting-your-software#report-a-security-check"
        );
    });

    test("links to the complete setup and reporting guide without duplicating snippets", () => {
        const { unmount } = renderDoc("quickstart");
        expect(within(screen.getByRole("region", { name: "Step 6: Install and configure" })).getByRole("link")).toHaveAttribute(
            "href", "/docs/connecting-your-software"
        );
        expect(within(screen.getByRole("region", { name: "Step 7: Send your first check" })).getByRole("link")).toHaveAttribute(
            "href", "/docs/connecting-your-software#report-a-security-check"
        );
        expect(screen.queryByRole("button", { name: /Copy/ })).not.toBeInTheDocument();
        unmount();
        renderDoc("connecting-your-software");
        expect(screen.getByRole("heading", { name: "Django configuration" })).toBeInTheDocument();
        expect(screen.getByRole("heading", { name: "FastAPI configuration" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Copy connection check" })).toBeInTheDocument();
    });

    test("the snippets are defined once, in snippets.js", () => {
        const contentDir = __dirname;
        const definers = fs
            .readdirSync(contentDir)
            .filter((name) => !name.includes(".test."))
            .filter((name) => fs.readFileSync(path.join(contentDir, name), "utf8").includes('pip install "gait-sdk'));
        expect(definers).toEqual(["snippets.js"]);
    });
});

describe("Glossary", () => {
    test("is alphabetical", () => {
        const terms = GLOSSARY.map(([term]) => term);
        expect(terms).toEqual([...terms].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })));
    });

    test.each(GLOSSARY.map(([term, , target]) => [term, target]))("%s links to a real page (and section): %s", async (term, target) => {
        const [slug, section] = target.split("#");
        expect(findDocPage(slug)).not.toBeNull();
        if (!section) return;
        renderDoc(slug);
        // eslint-disable-next-line testing-library/no-node-access -- a link's #fragment targets an element id
        expect(document.getElementById(section)).not.toBeNull();
        await settleDiagrams();
    });

    test("each term links with the page's title", () => {
        renderDoc("glossary");
        // eslint-disable-next-line testing-library/no-node-access -- glossary links target an element id
        const entry = document.getElementById("term-site-facility");
        expect(within(entry).getByRole("link", { name: "Teams, roles & invites" })).toHaveAttribute(
            "href",
            "/docs/teams-roles-and-invites#sites-inside-an-org"
        );
    });
});

describe("Automated security response", () => {
    // Internal vocabulary that must never appear on this page.
    const INTERNAL_TERMS = [
        "agent0",
        "b-agent",
        "commander",
        "investigator",
        "red team",
        "validator",
        "deployer",
        "principal",
        "capability",
        "openai",
        "heroku",
        "/api/",
    ];

    test("has no status badges and no internal names", async () => {
        renderDoc("automated-security-response");
        // eslint-disable-next-line testing-library/no-node-access -- no status badge element may exist on this page
        expect(document.querySelector(".doc-status")).toBeNull();
        const text = screen.getByRole("article").textContent.toLowerCase();
        expect(INTERNAL_TERMS.filter((term) => text.includes(term))).toEqual([]);
        expect(screen.getByText(/They don't investigate, change or deploy Lumen\./)).toBeInTheDocument();
        await settleDiagrams();
    });
});
