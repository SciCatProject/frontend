import {
  DetailsComponentConfig,
  DetailsSectionConfig,
} from "shared/modules/configurable-details/configurable-details.models";

/**
 * Default `publishedDataDetailComponent.customization`: reproduces the layout
 * that used to be hardcoded in `PublisheddataDetailsComponent` (Publication
 * Status, General Information, Creator Information, File information,
 * Related Documents, actions + JSON view cards, and the right-column
 * thumbnail rendered as a `col: 2` section on the 10-column grid).
 */
export const DEFAULT_PUBLISHED_DATA_DETAIL_CUSTOMIZATION: DetailsSectionConfig[] =
  [
    {
      type: "regular",
      label: "Publication Status",
      icon: "info",
      order: 0,
      row: 1,
      col: 8,
      actions: ["amend", "register", "publish"],
      fields: [
        { element: "text", source: "status", order: 0, dataCy: "status" },
        {
          element: "date",
          source: "registeredTime",
          order: 1,
          hideWhenEmpty: true,
        },
      ],
    },
    {
      type: "regular",
      label: "General Information",
      icon: "description",
      order: 1,
      row: 1,
      col: 8,
      fields: [
        { element: "text", source: "title", order: 0 },
        { element: "text", source: "abstract", order: 1 },
        {
          element: "copy",
          source: "doi",
          order: 2,
          id: "doiRow",
          copyDataCy: "copyDoiButton",
        },
        {
          element: "linky",
          source: "landingPageUrl",
          order: 3,
          hideWhenEmpty: true,
        },
        {
          element: "text",
          source: "metadata.publicationYear",
          order: 4,
          hideWhenEmpty: true,
        },
      ],
    },
    {
      type: "regular",
      label: "Creator Information",
      icon: "person",
      order: 2,
      row: 1,
      col: 8,
      hideWhenEmpty: true,
      fields: [
        { element: "text", source: "metadata.creators", order: 0 },
        {
          element: "text",
          source: "metadata.contributors",
          order: 1,
          hideWhenEmpty: true,
        },
        {
          element: "text",
          source: "metadata.affiliation",
          order: 2,
          hideWhenEmpty: true,
        },
        {
          element: "text",
          source: "metadata.publisher.name",
          order: 3,
          hideWhenEmpty: true,
        },
      ],
    },
    {
      type: "regular",
      label: "File information",
      icon: "folder",
      order: 3,
      row: 1,
      col: 8,
      hideWhenEmpty: true,
      fields: [
        {
          element: "linky",
          source: "metadata.downloadLink",
          order: 0,
          hideWhenEmpty: true,
        },
        {
          element: "text",
          source: "sizeOfArchive",
          order: 1,
          pipe: "filesize",
          hideWhenEmpty: true,
        },
        {
          element: "text",
          source: "numberOfFiles",
          order: 2,
          hideWhenEmpty: true,
        },
        {
          element: "text",
          source: "metadata.resourceType",
          order: 3,
          hideWhenEmpty: true,
        },
        {
          element: "linky",
          source: "metadata.dataDescription",
          order: 4,
          pipe: "descriptionTitle",
          hideWhenEmpty: true,
        },
      ],
    },
    {
      type: "regular",
      label: "Related Documents",
      icon: "library_books",
      order: 4,
      row: 1,
      col: 8,
      actions: ["editDatasetList"],
      fields: [
        {
          element: "text",
          source: "metadata.relatedPublications",
          order: 0,
          hideWhenEmpty: true,
        },
        {
          element: "internalLink",
          source: "datasetPids",
          order: 1,
          hideWhenEmpty: true,
        },
      ],
    },
    {
      type: "actions",
      label: "Actions",
      icon: "build",
      order: 5,
      row: 1,
      col: 8,
      actions: ["edit"],
    },
    {
      type: "jsonView",
      label: "Published Data JSON View",
      order: 6,
      row: 2,
      col: 8,
    },
    {
      type: "thumbnail",
      label: "Thumbnail",
      source: "metadata.thumbnail",
      order: 0,
      row: 1,
      col: 2,
    },
  ];

export const DEFAULT_PUBLISHED_DATA_DETAIL_COMPONENT: DetailsComponentConfig & {
  enableCustomizedComponent: boolean;
} = {
  enableCustomizedComponent: true,
  tileRestrictedIconVisible: false,
  tileRestrictedIconGroups: ["admin"],
  customization: DEFAULT_PUBLISHED_DATA_DETAIL_CUSTOMIZATION,
};
