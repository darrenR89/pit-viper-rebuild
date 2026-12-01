// Helpers for the generated stories.

// The live Web Component stories are written as WebComponentStory(`<pv-... ></pv-...>`).
// That helper isn't published, so this is the plainest reading of it: put the HTML in the page
// the way a non-Vue consumer would, so the elements parse their own attributes
// (including data-json-props). The component renders nothing itself and inserts the HTML
// next to its placeholder. The custom elements come from pv-components.iife.js, loaded in
// .storybook/preview-head.html.
export const WebComponentStory = (html) => ({
  render: () => ({
    mounted() {
      const t = document.createElement('template');
      t.innerHTML = html.trim();
      this.$el.parentNode.insertBefore(t.content, this.$el.nextSibling);
    },
    render: () => null,
  }),
});

// Many live Vue stories are written as VueComponentStory({ args, components, template }).
// That helper isn't published either; this mirrors the obvious meaning.
export const VueComponentStory = ({ components = {}, template, setup, ...rest }) => ({
  ...rest,
  render: (args) => ({
    components,
    setup() { return { args, ...(setup ? setup(args) || {} : {}) }; },
    template,
  }),
});

// Builds a story from a thunk that returns the live "Show code" object.
// If the source throws (it refers to something only the original story file defines),
// fall back to rendering the component with the live args and record why.
export function story(thunk, base) {
  let obj;
  let fallback = null;
  try {
    obj = thunk() || {};
  } catch (e) {
    obj = {};
    fallback = String(e && e.message ? e.message : e).slice(0, 200);
  }
  const rebuild = { ...(base.parameters?.rebuild || {}), fallback };
  return {
    ...obj,
    name: base.name,
    args: { ...(obj.args || {}), ...base.args },
    parameters: { ...(obj.parameters || {}), ...base.parameters, rebuild },
  };
}
