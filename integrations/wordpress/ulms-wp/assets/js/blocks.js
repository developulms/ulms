(function (wp) {
    'use strict';

    if (!wp || !wp.blocks || !wp.element || !wp.components || !wp.serverSideRender) {
        return;
    }

    var el = wp.element.createElement;
    var Fragment = wp.element.Fragment;
    var registerBlockType = wp.blocks.registerBlockType;
    var InspectorControls = wp.blockEditor ? wp.blockEditor.InspectorControls : wp.editor.InspectorControls;
    var PanelBody = wp.components.PanelBody;
    var RangeControl = wp.components.RangeControl;
    var ServerSideRender = wp.serverSideRender;

    var definitions = [
        {
            name: 'university-identity',
            title: wp.i18n.__('University Identity', 'ulms-university-gateway'),
            description: wp.i18n.__('Display the configured institution name and tagline.', 'ulms-university-gateway'),
            shortcode: 'ulms_university'
        },
        {
            name: 'university-announcements',
            title: wp.i18n.__('University Announcements', 'ulms-university-gateway'),
            description: wp.i18n.__('Display published university announcements.', 'ulms-university-gateway'),
            shortcode: 'ulms_announcements'
        },
        {
            name: 'academic-programmes',
            title: wp.i18n.__('Academic Programmes', 'ulms-university-gateway'),
            description: wp.i18n.__('Display the public academic programme catalogue.', 'ulms-university-gateway'),
            shortcode: 'ulms_programs'
        },
        {
            name: 'university-departments',
            title: wp.i18n.__('University Departments', 'ulms-university-gateway'),
            description: wp.i18n.__('Display university departments and faculty affiliations.', 'ulms-university-gateway'),
            shortcode: 'ulms_departments'
        },
        {
            name: 'university-events',
            title: wp.i18n.__('University Events', 'ulms-university-gateway'),
            description: wp.i18n.__('Display upcoming university events.', 'ulms-university-gateway'),
            shortcode: 'ulms_events'
        }
    ];

    definitions.forEach(function (definition) {
        registerBlockType('ulms/' + definition.name, {
            title: definition.title,
            description: definition.description,
            icon: 'welcome-learn-more',
            category: 'widgets',
            attributes: {
                limit: {
                    type: 'number',
                    default: 10
                }
            },
            edit: function (props) {
                var limit = Number(props.attributes.limit) || 10;
                return el(
                    Fragment,
                    {},
                    el(
                        InspectorControls,
                        {},
                        el(
                            PanelBody,
                            { title: wp.i18n.__('Display settings', 'ulms-university-gateway'), initialOpen: true },
                            el(RangeControl, {
                                label: wp.i18n.__('Number of items', 'ulms-university-gateway'),
                                value: limit,
                                onChange: function (value) {
                                    props.setAttributes({ limit: value });
                                },
                                min: 1,
                                max: 25
                            })
                        )
                    ),
                    el(ServerSideRender, {
                        block: 'ulms/' + definition.name,
                        attributes: { limit: limit }
                    })
                );
            },
            save: function () {
                return null;
            }
        });
    });
}(window.wp));
