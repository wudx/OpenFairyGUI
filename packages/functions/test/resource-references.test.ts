import test from 'ava';
import { Document } from '@openfairygui/core';
import { collectPackageResourceReferences } from '../src/publish/resource-references.js';

test('resource reference scanner separates local resources from external packages', (t) => {
	const doc = new Document();
	const pkg = doc.createPackage('Main');
	pkg.setId('main0001');

	const component = doc.createComponent('Entry');
	component.setId('entry001');

	const label = doc.createGTextField('label');
	label
		.setId('label001')
		.setFont('ui://main0001font0001')
		.setText('[img]ui://shared01/image001[/img] ui://main0001/textIcon');
	component.addChild(label);

	const loader = doc.createGLoader('loader');
	loader.setId('loader01').setUrl('ui://main0001/loaderImage');
	component.addChild(loader);

	const shared = doc.createGComponent('shared');
	shared
		.setId('shared01')
		.setSrc('panel001')
		.setPackageId('shared01')
		.setPropertyOverrides([{ target: 'icon', propertyId: 1, value: 'ui://main0001/overrideIcon' }]);
	component.addChild(shared);

	const list = doc.createGList('choices');
	list.setId('list0001').setListItems([
		{
			title: null,
			selectedTitle: null,
			icon: null,
			selectedIcon: 'ui://main0001/listSelected',
			url: null,
			name: null,
			level: 0,
			isFolder: null,
			propertyOverrides: [{ target: 'icon', propertyId: 1, value: 'ui://main0001/listOverride' }],
		},
	]);
	component.addChild(list);

	const clearedText = doc.createGTextField('cleared-text');
	clearedText.setText('ui://main0001/clearedText').setAutoClearText(true);
	component.addChild(clearedText);
	const clearedLoader = doc.createGLoader('cleared-loader');
	clearedLoader.setUrl('ui://main0001/clearedLoader').setClearOnPublish(true);
	component.addChild(clearedLoader);
	const clearedList = doc.createGList('cleared-list');
	clearedList.setAutoClearItems(true).setListItems([
		{
			title: null,
			selectedTitle: null,
			icon: 'ui://main0001/clearedList',
			selectedIcon: null,
			url: null,
			name: null,
			level: 0,
			isFolder: null,
		},
	]);
	component.addChild(clearedList);

	pkg.addResource(component);

	const references = collectPackageResourceReferences(pkg);
	t.deepEqual([...references.localResourceIds].sort(), [
		'font0001',
		'listOverride',
		'listSelected',
		'loaderImage',
		'overrideIcon',
		'textIcon',
	]);
	t.deepEqual([...references.packageIds], ['shared01']);
	t.deepEqual([...references.resourceKeys].sort(), [
		'main0001:font0001',
		'main0001:listOverride',
		'main0001:listSelected',
		'main0001:loaderImage',
		'main0001:overrideIcon',
		'main0001:textIcon',
		'shared01:image001',
		'shared01:panel001',
	]);
});

test('cross-package child sources never count as local resources on id collision', (t) => {
	const doc = new Document();
	const pkg = doc.createPackage('Battle');
	pkg.setId('battle001');

	const component = doc.createComponent('BattlePanel');
	component.setId('panel001');

	// Battle declares its own "lon59" (an unreferenced image) while the child below points at the
	// unrelated Common.BtnCom resource that happens to use the same id.
	const foreignButton = doc.createGComponent('btnSetting');
	foreignButton.setId('child001').setSrc('lon59').setPackageId('common01');
	component.addChild(foreignButton);

	const localGate = doc.createGComponent('boxGate');
	localGate.setId('child002').setSrc('gate001');
	component.addChild(localGate);

	const explicitLocalHeart = doc.createGComponent('heart');
	explicitLocalHeart.setId('child003').setSrc('heart001').setPackageId('battle001');
	component.addChild(explicitLocalHeart);

	pkg.addResource(component);

	for (const options of [{}, { exportedOnly: true }] as const) {
		if (options.exportedOnly) component.setExported(true);
		const references = collectPackageResourceReferences(pkg, doc, options);
		t.deepEqual([...references.localResourceIds].sort(), ['gate001', 'heart001']);
		t.deepEqual([...references.packageIds], ['common01']);
		t.deepEqual([...references.resourceKeys].sort(), ['battle001:gate001', 'battle001:heart001', 'common01:lon59']);
	}
});
