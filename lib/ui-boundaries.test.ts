import test from "node:test";
import assert from "node:assert/strict";
import { auditProductSource } from "../scripts/check-ui-boundaries.mjs";

test("UI boundary rejects raw controls, inline layout and unstyled escape hatches", () => {
  const issues = auditProductSource(
    "Example.tsx",
    "<button style={{padding:12}} unstyled>Save</button>",
  );
  assert.equal(issues.length, 4);
  assert.equal(
    auditProductSource(
      "Example.tsx",
      '<Button variant="unstyled">{label}</Button>',
    ).length,
    1,
  );
  assert.equal(
    auditProductSource(
      "Example.tsx",
      "const label = sv ? 'Spara resultat' : 'Save result'",
    ).length,
    1,
  );
  assert.equal(
    auditProductSource("Example.tsx", "<Button>Save</Button>").length,
    1,
  );
  assert.equal(
    auditProductSource("Example.tsx", '<Input aria-label="Name"/>').length,
    1,
  );
});
test("UI boundary accepts semantic content, library components, catalog copy and data limits", () => {
  assert.deepEqual(
    auditProductSource(
      "Example.tsx",
      '<main><h1>{uiCopy("title",sv)}</h1><Input maxLength={limit}/><Button onClick={save}>{label}</Button></main>',
    ),
    [],
  );
});

test("UI boundary audits patterns and limits dynamic styles to reviewed compositions", () => {
  assert.equal(
    auditProductSource(
      "components/patterns/example.tsx",
      "<button>{label}</button>",
    ).length,
    1,
  );
  assert.equal(
    auditProductSource(
      "components/patterns/example.tsx",
      "<span style={dataStyles} />",
    ).length,
    1,
  );
  assert.deepEqual(
    auditProductSource(
      "components/patterns/colour-presentation.tsx",
      "<span style={colourProperties(values)} />",
    ),
    [],
  );
  assert.equal(
    auditProductSource(
      "components/patterns/colour-presentation.tsx",
      "<input style={colourProperties(values)} />",
    ).length,
    1,
  );
  assert.equal(
    auditProductSource(
      "components/patterns/colour-presentation.tsx",
      "<Button>Copy</Button>",
    ).length,
    1,
  );
});

test("UI boundary rejects legacy control styling on library components", () => {
  assert.equal(
    auditProductSource(
      "Example.tsx",
      '<Button className="legibly-button legibly-button-secondary">{label}</Button>',
    ).length,
    1,
  );
  assert.equal(
    auditProductSource("Example.tsx", '<Input className="input" />').length,
    1,
  );
  assert.deepEqual(
    auditProductSource("Example.tsx", '<Input className="scan-form-url" />'),
    [],
  );
});

test("Information and settings use static sections instead of expanders", () => {
  assert.equal(
    auditProductSource("Example.tsx", "<Accordion>{content}</Accordion>")
      .length,
    1,
  );
  assert.equal(
    auditProductSource(
      "Example.tsx",
      "<CollapsibleTrigger>{title}</CollapsibleTrigger>",
    ).length,
    1,
  );
  assert.deepEqual(
    auditProductSource(
      "Example.tsx",
      "<ContentSection title={title}>{content}</ContentSection>",
    ),
    [],
  );
});
