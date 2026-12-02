"use strict";

window.TutorialCourse = {
  id: "{{COURSE_ID}}",
  title: "{{COURSE_TITLE}}",
  intro: { lead: "Use Fit to bring the whole design into view." },
  finish: { title: "You framed the design", text: "You can use Fit whenever the design moves off screen." },
  steps: [
    {
      id: "viewport", chapter: "Find the design", title: "Meet the viewport",
      text: "The 3D viewport is where you build and view a part. Turning the view lets you look at the same part from another side.",
      target: {view:true}, button: "OK"
    },
    {
      id: "fit", chapter: "Find the design", title: "Fit the design in the viewport",
      text: "Choose the highlighted Fit command to frame the design in the viewport.",
      target: {command:"view.fit"}, done: {command:"view.fit"},
      review: "Fit frames the whole design. The model’s dimensions stay the same.",
      reviewPause: {duration:3000, navigation:true}
    }
  ]
};
