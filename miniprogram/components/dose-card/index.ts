Component({
  properties: {
    item: { type: Object, value: {} },
    showActions: { type: Boolean, value: true },
  },
  methods: {
    onTaken() {
      this.triggerEvent("taken", { id: this.data.item.id });
    },
    onSkip() {
      this.triggerEvent("skip", { id: this.data.item.id });
    },
  },
});
