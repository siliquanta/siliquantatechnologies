BEGIN;
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS author_name text NOT NULL DEFAULT '';
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS author_role text NOT NULL DEFAULT '';
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS reviewer_name text NOT NULL DEFAULT '';
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS references_text text NOT NULL DEFAULT '';
ALTER TABLE siliquanta.blog_posts ADD COLUMN IF NOT EXISTS review_required boolean NOT NULL DEFAULT true;
INSERT INTO siliquanta.blog_posts(slug,title,excerpt,body,category,cover,status,references_text,review_required) VALUES('setup-hold-slack-worked-example','Setup and Hold Timing: A Worked Static Timing Analysis Example','Calculate setup and hold slack for a simple register path, understand why the two checks differ, and learn a practical timing-report review sequence.','Static timing analysis (STA) checks whether a design can meet timing constraints without simulating every possible input sequence. The starting point is a timing path, not a single frequency number. This example uses illustrative values in nanoseconds, not measurements from a production chip.

## Define the register-to-register path
Consider a launch flip-flop, combinational logic and a capture flip-flop sharing a nominal 1 ns clock. Assume zero skew and uncertainty for the first calculation. Use separate maximum and minimum propagation delays for setup and hold. In a real implementation these are obtained from characterized libraries and interconnect estimates or extraction at the relevant analysis corners.

## Setup: does the late data arrive in time?
Assume maximum clock-to-Q delay = 0.10 ns, maximum combinational and interconnect delay = 0.72 ns, and capture setup time = 0.08 ns. The data arrives at 0.82 ns. The required arrival time is 1.00 - 0.08 = 0.92 ns. Setup slack = required time - arrival time = +0.10 ns. Under these simplified assumptions the setup check passes.

Now increase the maximum data-path delay by 0.15 ns. Arrival becomes 0.97 ns and slack becomes -0.05 ns. A negative setup slack is a violation, not a statement that every silicon sample will fail. It means the specified timing model and constraints are not satisfied.

## Hold: does the early data change too soon?
For a same-edge hold check assume minimum clock-to-Q delay = 0.04 ns, minimum combinational delay = 0.03 ns, and capture hold time = 0.09 ns. Earliest arrival = 0.07 ns. Required minimum arrival = 0.09 ns. Hold slack = arrival - required = -0.02 ns. Setup can pass while hold fails. Increasing the clock period does not directly fix this simplified same-edge hold violation.

Adding delay to the short data path may help hold, but consumes setup margin and can change power and area. Check both analyses again after any modification.

## What changes in a real flow?
Clock latency and skew, uncertainty, clock edge relationships, derates, parasitics, and process-voltage-temperature conditions all matter. Generated clocks, exceptions and multicycle constraints require deliberate validation. Do not change exceptions simply to make a negative-slack report disappear. Check whether paths are genuinely constrained and whether the analysis mode matches the functional intent.

## A practical report review checklist
- Confirm the launch and capture clocks, endpoints, check type and analysis corner.
- Verify that units and clock constraints match the design specification.
- Inspect clock path and data path separately; identify large cell or net delays.
- Review setup and hold across relevant modes and corners after each change.
- Compare pre-route and post-route reports because extracted interconnect changes path delays.

## Practice exercise
Repeat the example with maximum combinational delay 0.80 ns and minimum delay 0.06 ns. Holding the other assumptions constant gives setup slack +0.02 ns and hold slack +0.01 ns. Introduce a 0.03 ns later capture clock in the simple model: setup gains 0.03 ns while hold loses 0.03 ns. Explain why the same change helps one check and hurts the other.

These calculations are deliberately simplified. Use the physical design curriculum to progress from timing fundamentals to placement, CTS and routing, then validate a report using an authorized tool and example design. The references describe implementation and analysis context; the numerical exercise is an original teaching example.','Physical design','physical-design','draft','https://openroad.readthedocs.io/en/latest/main/README.html
https://www.cadence.com/en_US/home/resources/datasheets/innovus-implementation-system-ds.html',true) ON CONFLICT(slug) DO NOTHING;
INSERT INTO siliquanta.blog_posts(slug,title,excerpt,body,category,cover,status,references_text,review_required) VALUES('uvm-fifo-scoreboard-checklist','SystemVerilog and UVM: Designing a FIFO Scoreboard','A practical FIFO verification plan using a reference queue, monitors, scoreboard comparisons, assertions and functional coverage.','A verification environment should answer two different questions: did the design produce the expected result, and did the tests exercise the situations that matter? A scoreboard addresses the first question; coverage helps address the second. A FIFO is a useful small design for learning both.

## Start with the interface contract
For this illustrative synchronous FIFO, assume a depth of four entries, an active reset and separate valid/ready handshakes for writing and reading. An operation occurs only on a rising clock edge where its handshake is accepted. The specification must define simultaneous read/write behavior when the FIFO is full or empty, whether a same-cycle bypass exists, and reset semantics. There is no universal answer across FIFO implementations.

Write a table of accepted operations for each boundary state before implementing a testbench. For this exercise assume no empty bypass and that the read result represents the oldest item present before the edge.

## Build the components
A sequence creates transaction requests. The driver translates them into interface activity. A monitor observes actual handshakes rather than assuming every requested operation succeeded. The scoreboard receives observed transactions and compares them against an independent model. In UVM, analysis ports and analysis FIFOs can connect monitoring and checking components. The precise topology depends on the design.

Keep the model simple: use a queue of expected data values. On reset, clear the queue in accordance with the interface contract. For an accepted read, remove the oldest expected value and compare it with the observed output at the specified sampling time. For an accepted write, append the observed input value. If both are accepted on the same edge, evaluate both against the documented pre-edge state; for this exercise process the existing read before appending the write.

## Walk through a small trace
- Reset: expected queue is empty.
- Accept write A: expected queue becomes [A].
- Accept write B: expected queue becomes [A, B].
- Accept read: expected A; compare with actual output. Queue becomes [B].
- Accept read and write C on one edge: expected read B; final queue is [C].

A mismatch identifies an observable failure, not necessarily the root cause. Log the clock cycle, expected and actual values, operation, model occupancy and reset history. Examine sampling timing before blaming the RTL. Monitor synchronization matters when separate read and write monitors report transactions in nondeterministic order.

## Add assertions and coverage
Assertions can check local invariants such as occupancy limits in a suitable reference model, stable output during an interface stall if required by the protocol, and prohibited operations. Avoid assuming a flag is combinational or registered unless the specification says so.

Cover empty, one item, intermediate occupancy, almost full and full. Cross occupancy with accepted read/write combinations. Include repeated stalls, reset during traffic and recovery from full. Do not count impossible combinations as goals; document exclusions. A high coverage percentage does not prove correctness, and a scoreboard that never receives transactions can appear to pass.

## Debug exercise
Create a directed test with two distinct writes and two reads. Deliberately modify a disposable reference RTL design to return the most recently written value instead of the oldest. Confirm the scoreboard reports a mismatch. Then restore the correct implementation and run boundary tests. Keep the test seed, design version, transcript and expected result as evidence.

The exercise is a proposed lab, not a claim that it has been run on Siliquanta''s infrastructure. Review the reference implementation and the actual FIFO contract before translating the model into runnable SystemVerilog or UVM code.','Design verification','design-verification','draft','https://accellera.org/downloads/standards',true) ON CONFLICT(slug) DO NOTHING;
INSERT INTO siliquanta.blog_posts(slug,title,excerpt,body,category,cover,status,references_text,review_required) VALUES('drc-lvs-matching-layout-checklist','Analog IC Layout: DRC, LVS and Device Matching Explained','Learn how physical rules, circuit connectivity and matching constraints differ, with an illustrative matched-transistor layout review checklist.','A clean analog layout is more than a drawing of a schematic. Geometry affects manufacturability, connectivity, parasitics and the relative behavior of devices. This guide separates three checks that beginners often confuse.

## DRC: can the geometry meet the rules?
Design rule checking compares layout shapes with manufacturing constraints encoded in the applicable rule deck. A spacing error could mean two polygons are too close; an enclosure rule could require a via to be surrounded by sufficient metal. Exact distances depend on the process and layer combination. Do not copy a number from another technology node or assume an educational deck qualifies as foundry signoff.

When a DRC marker appears, inspect the layers, geometry and rule definition. Correct the actual cause, then rerun the affected checks and ultimately the complete applicable deck. One repaired marker can create another violation elsewhere.

## LVS: does the layout represent the circuit?
Layout versus schematic compares a netlist extracted from the layout with the intended circuit representation. Devices, connections and relevant parameters must match under the tool''s configured comparison rules. For example, two transistor gates that should be on separate nets may be inadvertently joined by a metal shape. DRC can pass while LVS detects the incorrect connection.

Start a mismatch investigation with power and ground labels, opens and shorts, device recognition and hierarchical pin connections. A mismatch report is a diagnostic aid. Check extraction settings and permitted device reductions before interpreting an apparent device-count discrepancy.

## Matching: can nominally equal devices behave similarly?
Consider two matched transistor groups A and B, each split into two equal unit devices. In a simplified one-dimensional layout, position the units at x = 0, 1, 2 and 3 in the order A B B A. The centroid of A is (0 + 3)/2 = 1.5 and that of B is (1 + 2)/2 = 1.5. This illustrative common-centroid arrangement can reduce sensitivity to a first-order linear gradient under ideal assumptions.

It does not eliminate random mismatch, nonlinear gradients, stress or routing asymmetry. Actual device orientation, well proximity, guard rings, dummy structures, contacts, equal loading and parasitics depend on the circuit and process. Use the process design kit and circuit designer''s constraints rather than treating the pattern as a universal recipe.

## A small layout review workflow
- Confirm device sizes, multiplicity, orientation constraints and matching groups with the schematic.
- Sketch a unit-device arrangement, including required dummy structures and routing space.
- Inspect symmetry of gate, source and drain routing; avoid adding unequal parasitic loading.
- Run the appropriate DRC and LVS checks and investigate every unresolved issue.
- Extract parasitics and compare relevant post-layout circuit behavior against the design specification.

## Practice exercise
Compare A A B B with A B B A for the same four positions. The first pattern gives centroids 0.5 and 2.5, while the second gives equal centroids. Explain what a linear spatial gradient might do in each arrangement. Then sketch a routing plan and explain why equal centroids alone do not guarantee equal electrical behavior.

Use a legal educational PDK or the authorized course environment for real layout exercises. The KLayout documentation explains verification concepts; this simplified matching exercise is not a foundry-qualified layout or a measured result.','Analog layout','analog-layout','draft','https://klayout.org/downloads/master/doc-qt5/manual/lvs.html
https://klayout.org/downloads/master/doc-qt5/manual/index.html',true) ON CONFLICT(slug) DO NOTHING;
COMMIT;