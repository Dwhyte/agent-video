export default defineAppConfig({
  ui: {
    colors: {
      primary: "blue",
      neutral: "gray",
    },
    button: {
      slots: { base: 'rounded-control select-none duration-150 motion-reduce:transition-none [-webkit-tap-highlight-color:transparent]' },
      compoundVariants: [{ color: 'primary', variant: 'solid', class: 'text-white' }],
      defaultVariants: {
        variant: "soft",
        color: "secondary",
        size: "lg",
      },
    },
    badge: {
      defaultVariants: {
        variant: "soft",
        color: "secondary",
        size: "lg",
      },
    },
    input: {
      slots: { base: 'rounded-control' },
      defaultVariants: {
        variant: "subtle",
        size: "lg",
      },
    },
    select: {
      slots: { base: 'rounded-control' },
      defaultVariants: {
        variant: "subtle",
        size: "lg",
      },
    },
    textarea: {
      slots: { base: 'rounded-control' },
      defaultVariants: {
        variant: "subtle",
        size: "lg",
      },
    },
    selectMenu: {
      defaultVariants: {
        variant: "subtle",
        size: "lg",
      },
    },
    inputMenu: {
      defaultVariants: {
        variant: "subtle",
        size: "lg",
      },
    },
    inputNumber: {
      defaultVariants: {
        variant: "subtle",
        size: "lg",
      },
    },
    inputTags: {
      defaultVariants: {
        variant: "subtle",
        size: "lg",
      },
    },
    inputDate: {
      defaultVariants: {
        variant: "subtle",
        size: "lg",
      },
    },
    inputTime: {
      defaultVariants: {
        variant: "subtle",
        size: "lg",
      },
    },
    pinInput: {
      defaultVariants: {
        variant: "subtle",
        size: "lg",
      },
    },
    inputRating: {
      defaultVariants: {
        size: "lg",
      },
    },
    tabs: {
      defaultVariants: {
        size: "lg",
      },
    },
    checkbox: {
      defaultVariants: {
        size: "lg",
      },
    },
    checkboxGroup: {
      defaultVariants: {
        size: "lg",
      },
    },
    radioGroup: {
      defaultVariants: {
        size: "lg",
      },
    },
    switch: {
      defaultVariants: {
        size: "lg",
      },
    },
    slider: {
      defaultVariants: {
        size: "lg",
      },
    },
    stepper: {
      defaultVariants: {
        size: "lg",
      },
    },
    calendar: {
      defaultVariants: {
        size: "lg",
      },
    },
    colorPicker: {
      defaultVariants: {
        size: "lg",
      },
    },
    fileUpload: {
      defaultVariants: {
        size: "lg",
      },
    },
    formField: {
      defaultVariants: {
        size: "lg",
      },
    },
    fieldGroup: {
      defaultVariants: {
        size: "lg",
      },
    },
    dropdownMenu: {
      defaultVariants: {
        size: "lg",
      },
    },
    contextMenu: {
      defaultVariants: {
        size: "lg",
      },
    },
    commandPalette: {
      defaultVariants: {
        size: "lg",
      },
    },
    listbox: {
      defaultVariants: {
        size: "lg",
      },
    },
  },
});
