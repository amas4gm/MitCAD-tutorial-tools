import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { setImmediate as flush } from "node:timers/promises";
import { createContext, runInContext } from "node:vm";

const source = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

// Exercise the shipped scripts in the order a deferred tutorial page loads
// them. The fixture provides only the DOM and native bridge calls they use.
function startPage(configure = () => {}) {
  const elements = new Map(), timers = new Map(), guides = [], progress = [], places = [], demos = [];
  let clock = 0, timerId = 0, listener;
  const element = () => ({
    hidden:false, children:[], textContent:"",
    after() {}, focus() {}, pause() {},
    setAttribute(name,value) { this[name] = String(value); },
    querySelector() { return this.eyebrow ??= element(); },
    replaceChildren(...children) {
      this.children = children;
      this.textContent = children.map(child => typeof child === "string" ? child : child.textContent).join("");
    }
  });
  const get = id => {
    assert.ok(elements.has(id), "missing control " + id);
    return elements.get(id);
  };
  const documentElement = {style:{}, classList:{toggle(name,on) { documentElement[name] = Boolean(on); }}};
  const document = {
    hidden:false, getElementById:get, createElement:element, documentElement,
    body:{ insertAdjacentHTML(_position,markup) {
      for (const tag of markup.matchAll(/<[^<>]*\bid="([^"]+)"[^<>]*>/g)) {
        elements.set(tag[1], {...element(), hidden:/\bhidden\b/.test(tag[0]),checked:/\bchecked\b/.test(tag[0])});
      }
    }}
  };
  const state = {mode:"idle",guide:{}};
  const cad = {
    async state() { return state; },
    on(event,handler) { assert.equal(event,"*"); listener = handler; },
    async place(name) { places.push(name); },
    async setProgress(value) { progress.push(value); },
    async endStep() { state.guide = {}; },
    async demonstrate(demo) { demos.push(demo); },
    async shortcut(command) { return {command,platform:"windows",shortcuts:[]}; },
    async startStep(step) {
      guides.push(step);
      state.guide = {active:true,step};
      if (step.done?.mode === state.mode) complete(step.id);
    }
  };
  function complete(id) {
    if (state.guide.step?.id === id) {
      state.guide.active = false;
      state.guide.holding = state.guide.step.hold;
    }
    listener({event:"step_done",step:id});
  }
  const page = createContext({
    document, mitcad:cad, performance:{now:() => clock}, console:{log() {}}, TextEncoder,btoa,
    matchMedia:() => ({matches:false}),
    setTimeout(callback,delay) { timers.set(++timerId,{callback,at:clock+delay}); return timerId; },
    clearTimeout(id) { timers.delete(id); }
  });
  page.window = page;
  const html = source("starter/index.html");
  for (const match of html.matchAll(/<script defer src="([^"]+)"/g)) {
    const file = match[1] === "course.js" ? "starter/course.js" : match[1];
    runInContext(source(file),page,{filename:file});
    if (file === "starter/course.js") configure(page.TutorialCourse);
  }
  async function click(id) {
    const control = get(id);
    assert.equal(control.hidden,false,id);
    void control.onclick();
    await flush();
  }
  async function tick(ms) {
    const end = clock + ms;
    for (;;) {
      const next = [...timers].sort((a,b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      clock = next[1].at;
      timers.delete(next[0]);
      next[1].callback();
      await flush();
    }
    clock = end;
  }
  return {page,cad,get,click,tick,complete,document,progress,places,guides,demos,state,elements,
    phase:() => page.TutorialRuntime.state().phase, notify:event => listener(event)};
}

test("a learner can reach actions below a short pane and get back without a wheel",async () => {
  const f = startPage();
  const page = {scrollHeight:480,clientHeight:200,scrollTop:0};
  f.document.scrollingElement = page;
  await f.click("start-mouse");
  assert.equal(f.get("more-task").hidden,false);
  await f.click("more-task");
  assert.equal(page.scrollTop,150);
  await f.click("more-task");
  assert.equal(page.scrollTop,280);
  assert.match(f.get("more-task").textContent,/Top/);
  await f.click("more-task");
  assert.equal(page.scrollTop,0);
  page.scrollHeight=200;
  await f.click("confirm");
  assert.equal(f.get("more-task").hidden,true);
});

test("the text-only starter holds its reading screen and completes on native Fit", async () => {
  const f = startPage();
  await f.click("start-trackpad");
  assert.equal(f.phase(),"reading");
  assert.equal(f.get("confirm").textContent,"OK");
  assert.equal(f.state.guide.holding,true);
  assert.equal(f.guides.at(-1).navigation,false);
  assert.equal(f.get("playback").hidden,true);
  await f.click("confirm");
  assert.equal(f.phase(),"task");
  assert.equal(f.guides.at(-1).target.command,"view.fit");
  f.complete("viewport"); // Delayed event from the previous screen.
  await flush();
  assert.equal(f.phase(),"task");
  await f.tick(8000);
  assert.equal(f.demos.length,1);
  f.complete("fit"); await flush();
  assert.equal(f.phase(),"observing");
  assert.equal(f.state.guide.holding,true);
  assert.equal(f.guides.at(-1).navigation,true);
  assert.equal(f.get("review-countdown").hidden,false);
  f.document.hidden = true;
  await f.tick(3000);
  f.document.hidden = false;
  await f.tick(2999);
  assert.equal(f.phase(),"observing");
  await f.tick(1);
  assert.equal(f.phase(),"review");
  assert.equal(f.get("review-countdown").hidden,true);
  assert.equal(f.places.at(-1),"centre");
  await f.click("next");
  assert.equal(f.phase(),"complete");
  assert.equal(f.progress.at(-1).done,true);
  assert.equal(f.get("playback").hidden,true);
});

test("Show the input plays the step's demonstration on demand and hides without one", async () => {
  const f = startPage();
  await f.click("start-mouse");
  assert.equal(f.phase(),"reading");
  assert.equal(f.get("show-input").hidden,true,"a reading screen has no input to show");
  await f.click("confirm");
  assert.equal(f.phase(),"task");
  assert.equal(f.get("show-input").hidden,false);
  assert.match(source("runtime/shell.js"),/id="show-input"[^>]*>Show the input</);
  await f.click("show-input");
  assert.equal(f.demos.length,1);
  await f.tick(8000);
  assert.equal(f.demos.length,1,"pressing the button replaces the automatic demonstration");
  f.complete("fit"); await flush();
  assert.equal(f.get("show-input").hidden,true,"no demonstration after the step completes");
});

test("a tool-exit step completes however the tool ends and offers Show the input for Esc", async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"end-tool",text:"Press Esc once.",target:{view:true},done:null,
      keys:["Esc"],exitSketchTool:true,button:"Tool ended"});
  });
  f.state.mode = "sketch";
  await f.click("start-mouse"); await f.click("confirm");
  assert.equal(f.phase(),"task");
  // MITCAD's own state completes it: Esc, a right-click, or no tool already.
  assert.deepEqual({...f.guides.at(-1).done},{tool_entered:"selection"});
  assert.equal(f.get("confirm").hidden,true,"no button to press: the tool's state completes the step");
  assert.equal(f.get("show-input").hidden,false);
  await f.click("show-input");
  assert.equal(f.demos.length,1);
  assert.equal(f.demos[0].frames.length > 0,true);
  f.complete("end-tool"); await flush(); await flush();
  assert.notEqual(f.phase(),"task");
});

test("the learner can switch between mouse and touchpad at any point", async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"zoom",text:"Zoom the view.",target:{view:true},done:{navigate:"zoom"},navigate:"zoom"});
  });
  f.cad.navigation = async () => ({platform:"windows",
    mouse:{zoom:[{device:"mouse",input:"wheel",modifiers:[]}]},
    trackpad:{zoom:[{device:"trackpad",input:"pinch",fingers:2,modifiers:[]}]}});
  assert.equal(f.get("device-switch").hidden,true,"no switch before the learner chooses");
  await f.click("start-mouse");
  assert.equal(f.get("device-switch").hidden,false);
  assert.equal(f.get("use-mouse")["aria-pressed"],"true");
  await f.click("use-trackpad"); // On a reading screen: nothing to redraw.
  assert.equal(f.phase(),"reading");
  await f.click("confirm");
  assert.match(f.get("instruction").textContent + f.guides.at(-1).text,/pinch/);
  const shown = f.guides.length;
  await f.click("use-mouse");
  assert.equal(f.get("use-mouse")["aria-pressed"],"true");
  assert.equal(f.get("use-trackpad")["aria-pressed"],"false");
  assert.equal(f.phase(),"task");
  assert.equal(f.guides.length,shown + 1,"the action step is shown again");
  assert.match(f.guides.at(-1).text,/wheel/);
  assert.doesNotMatch(f.guides.at(-1).text,/pinch/);
  const saves = f.progress.length;
  await f.click("use-trackpad"); await f.click("use-mouse"); await f.click("use-trackpad");
  assert.equal(f.guides.length,shown+1);
  await f.tick(1100);
  assert.equal(f.guides.length,shown+2);
  assert.match(f.guides.at(-1).text,/pinch/);
  assert.equal(f.progress.length,saves);
  await f.click("use-mouse"); f.complete(f.guides.at(-1).id); await flush();
  await f.tick(1100);
  assert.equal(f.guides.length,shown+2,"a queued device switch must not reopen a completed step");
});

test("a navigation step leaves the camera free a moment before its review", async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"orbit",text:"Orbit.",target:{view:true},done:{navigate:"orbit"},navigate:"orbit",reviewPause:undefined});
  });
  f.cad.navigation = async () => ({platform:"windows",mouse:{orbit:[{device:"mouse",input:"middle",modifiers:[]}]},trackpad:{orbit:[]}});
  await f.click("start-mouse"); await f.click("confirm");
  f.complete("orbit"); await flush(); await flush();
  assert.equal(f.phase(),"observing");
  assert.equal(f.get("review-countdown").hidden,false);
  await f.tick(3900);
  assert.equal(f.phase(),"observing");
  await f.tick(200);
  assert.equal(f.phase(),"review");
});

test("a value step allows Undo and Delete and says at once when a wrong number was entered", async () => {
  let problem = "Give the circle a 10 mm diameter.";
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"diameter",text:"Type 10 mm and press Enter.",target:{view:true},done:null,
      test:"diameter",pollTest:true,button:"Check diameter",reviewPause:undefined});
    course.check = async () => problem;
  });
  const shortcut = f.cad.shortcut;
  f.cad.shortcut = async command => { if (command === "sketch.remove") throw new Error("MitCad has no command " + command); return shortcut(command); };
  await f.click("start-mouse"); await f.click("confirm");
  assert.deepEqual([...f.guides.at(-1).allow],["edit.undo","edit.redo","sketch.delete"]);
  await f.tick(1000);
  assert.equal(f.get("status").textContent,"","the starting problem is the instruction, not an error");
  problem = "The diameter is 20 mm. Press Esc to put down Sketch Dimension, then double-click the 20 mm value, type 10 mm and press Enter.";
  await f.tick(1000);
  assert.equal(f.get("status").textContent,problem);
  problem = "";
  await f.tick(1000);
  assert.notEqual(f.phase(),"task");
});

test("a value typed while the box step was shown completes the value step or is named at once", async () => {
  let problem = "Give the side 30 mm.";
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"label",text:"Place the label.",target:{view:true},done:null,button:"I see the box",review:"A box opened.",reviewPause:undefined});
    course.steps.push({id:"value",chapter:"Find the design",title:"Value",text:"Type 30 mm and press Enter.",review:"Set.",
      target:{view:true},done:null,test:"side",pollTest:true,button:"Check"});
    course.check = async () => problem;
  });
  await f.click("start-mouse"); await f.click("confirm");
  problem = "A side is 45 mm. Press Esc to put down Sketch Dimension, then double-click the 45 mm value, type 30 mm and press Enter.";
  await f.click("confirm"); await flush();
  await f.tick(5000);
  await f.click("next"); await flush(); await flush();
  assert.equal(f.page.TutorialRuntime.state().index,2);
  assert.equal(f.get("status").textContent,problem,"a wrong number typed early is named at once");
  problem = "";
  await f.tick(1000);
  assert.notEqual(f.phase(),"task","fixed: the step completes");
});

test("a panel setup step lists the values, holds OK and releases it once they all match", async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"make-cube",text:"Set up Extrude, then click OK.",target:{panel_button:"ok"},
      done:{command:"solid.extrude"},reviewPause:undefined,
      panelSetup:{command:"solid.extrude",inputs:[
        {key:"profiles",value:1,label:"Profiles",shows:"the square"},
        {key:"distance",value:"30 mm",label:"Distance"},
        {key:"operation",value:"new_body",label:"Operation",shows:"New Body"}]}});
  });
  let released = 0;
  f.cad.releaseHold = async () => { released++; };
  await f.click("start-mouse"); await f.click("confirm");
  assert.equal(f.guides.at(-1).holdCommit,true);
  assert.deepEqual({...f.guides.at(-1).target},{panel_button:"ok"});
  f.state.panel = {command:"solid.extrude",inputs:{profiles:1,distance:"12.5 mm",operation:"join"}};
  await f.tick(500);
  const items = f.get("setup").children;
  assert.equal(f.get("setup").hidden,false);
  assert.deepEqual(items.map(li => li.className),["done","",""]);
  assert.equal(items[2].textContent,"Operation: New Body");
  f.notify({event:"commit_held",command:"solid.extrude",attempt:1,panel:f.state.panel});
  assert.match(f.get("status").textContent,/OK waits.*Distance: 30 mm, Operation: New Body/);
  assert.equal(released,0);
  f.state.panel = {command:"solid.extrude",inputs:{profiles:1,distance:"30.000 mm",operation:"new_body"}};
  await f.tick(500);
  assert.equal(released,1);
  assert.equal(f.get("status").textContent,"Everything is set. Click OK.");
  await f.tick(500);
  assert.equal(released,1,"released once");
  // Flip out of the body: MITCAD itself turns the operation into Join.
  const started = f.guides.length;
  f.state.panel = {command:"solid.extrude",inputs:{profiles:1,distance:"30 mm",operation:"join"}};
  await f.tick(500);
  assert.equal(f.guides.length,started+1,"the step starts again, holding OK again");
  assert.equal(f.guides.at(-1).holdCommit,true);
  assert.match(f.get("status").textContent,/OK waits again.*Operation: New Body/);
  f.state.panel = {command:"solid.extrude",inputs:{profiles:1,distance:"30 mm",operation:"new_body"}};
  await f.tick(500);
  assert.equal(released,2,"released again once it matches");
});

test("the page follows MITCAD's theme", async () => {
  const f = startPage();
  const root = f.document.documentElement;
  f.state.theme = "dark";
  await f.click("start-mouse"); await f.click("confirm");
  await flush();
  assert.equal(root.dark,true);
  f.state.theme = "light";
  await f.click("use-trackpad"); await flush(); // Shows the step again.
  assert.equal(root.dark,false);
});

test("a pan with no touchpad gesture is taught with the Pan button", async () => {
  const f = startPage();
  f.cad.navigation = async () => ({platform:"windows",mouse:{pan:[{device:"mouse",input:"middle",modifiers:[]}]},trackpad:{pan:[]}});
  const pad = await f.page.LessonHints.prepare(f.cad,{id:"pan",text:"Pan.",target:{view:true},done:{navigate:"pan"},navigate:"pan"},"trackpad");
  assert.equal(pad.unavailable,undefined);
  assert.match(pad.instruction,/Pan button.*orientation cube/);
});

test("a click demonstration can aim at a circle's outline instead of the middle", async () => {
  const {page,cad} = startPage();
  const circle = {sketch:"S2",curve:"c3"};
  const plain = await page.LessonHints.prepare(cad,{text:"Click the circle.",target:{entity:circle},done:{pick:circle}},"trackpad");
  assert.equal(plain.demo.frames[0].at,undefined);
  const aimed = await page.LessonHints.prepare(cad,{text:"Click the circle.",target:{entity:circle},done:{pick:circle},demoAt:[.854,.146]},"trackpad");
  assert.ok(aimed.demo.frames.every(frame => frame.at[0] === .854 && frame.at[1] === .146));
});

test("a typed value step demonstrates typing, not clicking the moving value box", async () => {
  const {page,cad} = startPage();
  const step = {text:"Type 10.",target:{field:"diameter"},done:{field:"diameter",value:"10 mm"}};
  const help = await page.LessonHints.prepare(cad,step,"mouse");
  assert.equal(help.demo.frames.length,6);
  const svgs = help.demo.frames.map(frame => Buffer.from(frame.image.split(",")[1],"base64").toString());
  assert.match(svgs[0],/>1</);
  assert.match(svgs[5],/>0</);
  assert.ok(svgs.every(svg => !/<path d="M58 65V51/.test(svg)),"no mouse button is drawn");
});

test("a step that loses its in-progress point offers to place it again or returns to the tool", async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"diameter",text:"Type 10.",target:{field:"diameter"},
      done:{field:"diameter",value:"10 mm"},mismatchText:"Type 10 first.",
      lostInput:{tool:"sketch.circle",toolStep:"viewport",pointStep:"diameter",pointButton:"Place the center again"}});
  });
  f.state.mode = "sketch"; f.state.tool = "sketch.circle";
  await f.click("start-mouse"); await f.click("confirm");
  assert.equal(f.phase(),"task");
  f.notify({event:"mismatch",step:"diameter",got:{field:"diameter",value:""}}); await flush();
  assert.equal(f.get("status").textContent,"Type 10 first.");
  f.state.guide.target = {x:1,y:1,width:130,height:22};
  await f.tick(1200);
  assert.equal(f.get("resume").hidden,true,"the value box is still there");
  delete f.state.guide.target; // Esc took the center back: the box is gone.
  await f.tick(1200);
  assert.equal(f.get("resume").hidden,false);
  assert.equal(f.get("resume").textContent,"Place the center again");
  f.state.tool = "selection"; // A second Esc ended the tool.
  await f.tick(600);
  assert.equal(f.page.TutorialRuntime.state().index,0,"back to the tool step");
});

test("an author can lock the camera during inspection or omit the pause", async () => {
  for (const timed of [true,false]) {
    const f = startPage(course => {
      const fit = course.steps[1];
      fit.place = "right";
      if (timed) fit.reviewPause.navigation = false;
      else delete fit.reviewPause;
    });
    await f.click("start-mouse"); await f.click("confirm");
    assert.equal(f.places.at(-1),"right");
    f.complete("fit"); await flush();
    if (timed) {
      assert.equal(f.guides.at(-1).navigation,false);
      assert.equal(f.phase(),"observing");
      await f.tick(3000);
    }
    assert.equal(f.phase(),"review");
    assert.equal(f.get("review-countdown").hidden,true);
  }
});

test("command keys and animation respond to current platform bindings", async () => {
  const {page,cad} = startPage();
  const step = {text:"Choose Fit.",target:{command:"view.fit"},hintKind:"keys"};
  let key = "F";
  const requests = [];
  cad.shortcut = async command => {
    requests.push(command);
    return {platform:"macos",shortcuts:[{keys:[{key,modifiers:["ctrl"]}]}]};
  };
  const prepare = () => page.LessonHints.prepare(cad,step,"trackpad");
  let result = await prepare();
  assert.equal(result.keys.join(" + "),"Command + F");
  assert.match(result.instruction,/Command \+ F/);
  assert.ok(result.demo.frames.length > 1);
  key = "<";
  page.matchMedia = () => ({matches:true});
  result = await prepare();
  assert.equal(result.keys.join(" + "),"Command + <");
  assert.equal(result.demo.frames.length,1);
  const svg = Buffer.from(result.demo.frames[0].image.split(",")[1],"base64").toString();
  assert.match(svg,/Command \+ &lt;/);
  assert.deepEqual(requests,["view.fit","view.fit"]);
});

test("a step that keeps a selection goes back to its pick when the selection is lost", async () => {
  const line = {sketch:"S1",curve:"c1"};
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"pick-line",text:"Select the line.",target:{entity:line},done:{pick:line},review:"Picked."});
    course.steps.push({id:"dimension",chapter:"Find the design",title:"Dimension",text:"With the line selected, choose Sketch Dimension.",
      review:"Measured.",target:{command:"sketch.dimension"},done:{tool_entered:"sketch.dimension"},
      keepsSelection:"pick-line",selectionLostText:"The line is no longer selected."});
  });
  f.state.mode = "sketch"; f.state.tool = "selection";
  await f.click("start-mouse"); await f.click("confirm");
  f.complete("pick-line"); await flush(); await flush();
  await f.tick(5000);
  await f.click("next");
  assert.equal(f.page.TutorialRuntime.state().index,2);
  f.state.selection = [line];
  await f.tick(1000);
  assert.equal(f.page.TutorialRuntime.state().index,2,"a kept selection stays on the step");
  f.state.selection = [];
  await f.tick(1000);
  assert.equal(f.page.TutorialRuntime.state().index,1,"a lost selection goes back to the pick");
  assert.equal(f.get("status").textContent,"The line is no longer selected.");
});

test("a panel field out of view gets scroll advice until it is shown", async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"base-op",text:"Choose New Body.",target:{input:"operation"},done:null,
      button:"New Body is selected",panel:"Extrude"});
  });
  await f.click("start-mouse"); await f.click("confirm");
  await f.tick(1000);
  assert.equal(f.get("status").textContent,"Scroll down in the Extrude panel to show Operation.");
  f.state.guide.target = {x:10,y:10,width:150,height:26};
  await f.tick(1000);
  assert.equal(f.get("status").textContent,"");
});

test("a body hidden with the Browser eye gets advice to show it again", async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"browser",text:"Click the body's name in the Browser.",target:{browser:"Body1"},
      done:{pick:{body:"b1"}},watchBrowser:true,review:"Picked."});
    course.steps.push({id:"later",chapter:"Find the design",title:"Later",text:"Fit the view.",review:"Fitted.",
      target:{command:"view.fit"},done:{command:"view.fit"}});
  });
  const bodies = [{uid:"b1",name:"Body1",visible:true}];
  f.cad.query = async request => { assert.equal(request.query,"bodies"); return {count:1,bodies}; };
  await f.click("start-mouse"); await f.click("confirm");
  f.state.guide.target = {x:1,y:1,width:100,height:20};
  await f.tick(1000);
  assert.equal(f.get("status").textContent,"Select Body1 in the Browser: click its name, not the eye icon.");
  bodies[0].visible = false;
  await f.tick(1000);
  assert.equal(f.get("status").textContent,"The eye icon beside Body1 in the Browser hid it. Click the eye again to show it, then click the name Body1 to select it.");
  bodies[0].visible = true;
  f.complete("browser"); await flush(); await flush();
  await f.tick(5000);
  await f.click("next");
  bodies[0].visible = false;
  await f.tick(2000);
  assert.equal(f.get("status").textContent,"The eye icon beside Body1 in the Browser hid it. Click the eye again to show it.");
  bodies[0].visible = true;
  await f.tick(2000);
  assert.equal(f.get("status").textContent,"");
});

test("the glossary marks each word's first use and lists the words a lesson uses", async () => {
  const f = startPage(course => {
    course.glossary = [{term:"chamfer", definition:"A flat cut across a corner.", forms:["chamfer","chamfers"]}];
    course.glossaryOmit = ["origin"];
    Object.assign(course.steps[0],{text:"Draw a sketch on a plane. The sketch has two chamfers. Click Create Sketch at the origin."});
  });
  const g = f.page.LessonGlossary;
  const marked = text => g.parts(text).map(part => part.term ? "[" + part.text + "]" : part.text).join("");
  assert.equal(marked("Draw a sketch on a plane. The sketch has two chamfers. Click Create Sketch at the origin."),
    "Draw a [sketch] on a [plane]. The sketch has two [chamfers]. Click Create Sketch at the origin.");
  assert.equal(marked("Sketch the circle. Sketch Dimension measures it."),"[Sketch] the circle. Sketch Dimension measures it.");
  assert.equal(marked("Use Cut. Cut removes material."),"Use Cut. [Cut] removes material.");
  assert.equal(marked("CAD <b>"),"[CAD] <b>");
  assert.match(g.html("a <b> & a sketch"),/^a &lt;b&gt; &amp; a <span class="term" tabindex="0" data-term="sketch" aria-describedby="glossary-tip">sketch<\/span>$/);
  assert.deepEqual([...g.used(["a chamfer on a face"]).map(entry => entry.term)],["chamfer","face"]);
  assert.ok(f.elements.has("glossary"),"the welcome page lists the lesson's words");
  assert.ok(f.elements.has("glossary-tip"));
  await f.click("start-mouse");
  const shown = ["instruction","concept"].map(f.get).find(box => box.children.length);
  const words = shown.children.filter(child => typeof child !== "string");
  assert.deepEqual([...words.map(word => word.textContent)],["sketch","plane","chamfers"]);
  assert.equal(words[0]["data-term"],"sketch");
  assert.equal(words[0]["aria-describedby"],"glossary-tip");
  assert.match(shown.textContent,/Click Create Sketch at the origin\.$/);
});

test("gesture hints follow the selected device and an unbound gesture can be skipped", async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"zoom",text:"Zoom the view.",target:{view:true},done:{navigate:"zoom"},navigate:"zoom"});
  });
  let pinch = true;
  f.cad.navigation = async () => ({platform:"windows",
    mouse:{zoom:[{device:"mouse",input:"wheel",modifiers:[]}]},
    trackpad:{zoom:pinch ? [{device:"trackpad",input:"pinch",fingers:2,modifiers:["shift"]}] : []}});
  const step = f.page.TutorialCourse.steps[1];
  const pad = await f.page.LessonHints.prepare(f.cad,step,"trackpad");
  const mouse = await f.page.LessonHints.prepare(f.cad,step,"mouse");
  assert.match(pad.instruction,/Shift.*pinch/);
  assert.doesNotMatch(pad.instruction,/mouse/);
  assert.match(mouse.instruction,/wheel/);
  assert.notEqual(mouse.demo.frames[0].image,pad.demo.frames[0].image);
  pinch = false;
  await f.click("start-trackpad"); await f.click("confirm");
  assert.equal(f.guides.at(-1).done,undefined);
  assert.match(f.get("confirm").textContent,/Skip/);
  await f.click("confirm");
  assert.equal(f.phase(),"review");
  assert.match(f.get("review-text").textContent,/skipped/);
});

test("an orbit with no touchpad gesture is taught with the orientation cube", async () => {
  const f = startPage();
  f.cad.navigation = async () => ({platform:"windows",
    mouse:{orbit:[{device:"mouse",input:"middle",modifiers:["shift"]}]}, trackpad:{orbit:[]}});
  const step = {id:"orbit",text:"Orbit.",target:{view:true},done:{navigate:"orbit"},navigate:"orbit"};
  const pad = await f.page.LessonHints.prepare(f.cad,step,"trackpad");
  assert.equal(pad.unavailable,undefined);
  assert.match(pad.instruction,/orientation cube.*not at the model.*press the touchpad and drag/);
  assert.ok(pad.demo.frames.every(frame => frame.at[0] === 1 && frame.at[1] === 0 && frame.offset[0] < -60),"drawn at the cube, not mid-view");
  const mouse = await f.page.LessonHints.prepare(f.cad,step,"mouse");
  assert.match(mouse.instruction,/Shift/);
});

// Recorded regressions from Meet MITCAD, driven here with a mock bridge.
// Native input and screenshots are still needed to check focus and picking.
test("an uncommitted point cancels the tool without undoing the sketch",async () => {
  for (const empty of [true,false]) {
    const f = startPage(course => {
      Object.assign(course.steps[1],{id:"rim",test:"circle",target:{view:true},done:{point:"grid"},
        cancelIfEmpty:{id:"cancel",detect:async () => empty,reason:"Only a point.",instruction:"Press Esc.",returnTo:"viewport"},
        undoOnFailure:{id:"undo",instruction:"Undo the circle.",returnTo:"viewport"}});
      course.check = async () => "Invalid circle.";
    });
    f.state.mode="sketch";
    await f.click("start-mouse"); await f.click("confirm");
    f.complete("rim"); await flush();
    assert.equal(f.phase(),"repair");
    assert.deepEqual({...f.guides.at(-1).done},empty ? {tool_entered:"selection"} : {command:"edit.undo"});
    f.complete("rim"); await flush();
    assert.equal(f.phase(),"repair","late success for the original guide must not skip the repair");
    f.complete(empty ? "cancel" : "undo"); await flush();
    assert.equal(f.phase(),"reading");
  }
});

test("another shape during a tool exit is caught even before the next poll",async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"stop",target:{view:true},done:null,exitSketchTool:true,
      undoUnexpected:{id:"undo-extra",returnTo:"stop",instruction:"Use Undo.",detect:async () => "Extra circle."}});
  });
  f.state.mode="sketch";
  await f.click("start-mouse");await f.click("confirm");
  f.complete("stop");await flush();
  assert.equal(f.guides.at(-1).id,"undo-extra");
  assert.equal(f.phase(),"repair");
  f.notify({step:"undo-extra",event:"step_left",reason:"escape"});
  assert.equal(f.phase(),"repair-paused");
  assert.equal(f.get("resume").hidden,false);
  await f.click("resume");
  assert.equal(f.phase(),"repair");
  assert.equal(f.guides.at(-1).id,"undo-extra");
});

test("no box resets the tool and repairs the camera before the previous pick",async () => {
  let existing = true;
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"value",target:{view:true},done:null,button:"Check",
      repeatInput:{label:"No box?",destination:async () => existing ? null : "viewport",
        view:{command:"view.top",text:"Run Top View."}}});
  });
  f.state.mode="sketch";
  await f.click("start-mouse");await f.click("confirm");
  await f.click("repeat-input");
  assert.equal(f.phase(),"task");
  assert.match(f.get("status").textContent,/Double-click/);
  existing = false;
  await f.click("repeat-input");
  assert.equal(f.guides.at(-1).id,"reset-value");
  f.complete("reset-value"); await flush();
  assert.equal(f.guides.at(-1).done.command,"view.top");
  assert.equal(f.guides.at(-1).navigation,true);
  f.complete("face-value");await flush();
  assert.equal(f.phase(),"reading");
  assert.equal(f.get("repeat-input").hidden,true);
});

test("a cancelled measurement re-enters the required tool before asking for picks",async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"picks",target:{view:true},done:null,
      requiresTool:{command:"sketch.dimension",text:"Choose Dimension."}});
  });
  f.state.tool="selection"; f.state.mode="sketch";
  await f.click("start-mouse");await f.click("confirm");
  assert.equal(f.guides.at(-1).done.tool_entered,"sketch.dimension");
  f.state.tool="sketch.dimension";f.complete("restore-picks");await flush();
  assert.equal(f.phase(),"task");
  assert.equal(f.guides.at(-1).id,"picks");
});

test("a cancelled plane picker returns to Create Sketch only after idle persists",async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"plane",target:{view:true},done:{mode:"sketch"},
      lostInput:{cancelledStep:"viewport"}});
  });
  f.state.mode="pick_plane";
  await f.click("start-mouse"); await f.click("confirm");
  await f.tick(650);
  assert.equal(f.phase(),"task");
  f.state.mode="idle"; await f.tick(300);
  f.state.mode="sketch"; await f.tick(650);
  assert.equal(f.phase(),"task");
  f.state.mode="idle"; await f.tick(650);
  assert.equal(f.phase(),"reading");
  assert.match(f.get("status").textContent,/Create Sketch/);
});

test("a wrong panel commit discovered by the watcher guides Undo", async () => {
  const f = startPage(course => {
    Object.assign(course.steps[1],{id:"make",commitsPanel:true,
      undoOnFailure:{id:"remove",returnTo:"viewport",instruction:"Undo the extrusion."}});
    course.panelRecovery={inspectPanel:async () => null,
      watchPanel:(_id,_api,_active,closed) => closed({kind:"invalid",message:"Taper changed the volume."})};
  });
  await f.click("start-mouse");await f.click("confirm");
  assert.equal(f.phase(),"repair");
  assert.equal(f.guides.at(-1).done.command,"edit.undo");
  assert.match(f.get("status").textContent,/Taper/);
});
