document.addEventListener('DOMContentLoaded', function () {
    const datasetSelector = document.getElementById('datasetSelector');
    const container = document.getElementById('mynetwork');

    function loadAndGenerateNetwork(fileName) {
        fetch(fileName)
            .then(response => response.ok ? response.text() : Promise.reject(response.statusText))
            .then(rawData => generateNetwork(rawData))
            .catch(error => {
                console.error('Fetch Error:', error);
                alert('No se pudo cargar el archivo de datos: ' + fileName);
            });
    }

    datasetSelector.addEventListener('change', function () {
        loadAndGenerateNetwork(this.value);
    });

    loadAndGenerateNetwork(datasetSelector.value);

    function generateNetwork(rawData) {
        const lines = rawData.trim().split(/\r\n|\n/);
        const header = lines[0].split(';').map(h => h.trim());
        const is2022Format = header[header.length - 1] === 'Valor Ingreso';
        const dataLines = lines.slice(1);

        const nodes = new vis.DataSet();
        const edges = new vis.DataSet();
        const uniqueNodes = new Set();
        
        const parsedData = [];
        const donorPartyMap = new Map();

        // 1. Parse all data and map donor-party relationships
        dataLines.forEach(line => {
            const columns = line.split(';');
            let candidate, party, donor, amount;

            if (is2022Format) {
                if (columns.length < 4) return;
                candidate = columns[0].trim();
                party = columns[1].trim().replace(/"/g, '');
                donor = columns[2].trim().replace(/"/g, '');
                const amountStr = columns[3].trim().replace(/[$\s,]/g, '');
                amount = parseFloat(amountStr);
            } else {
                if (columns.length < 9) return;
                candidate = columns[0].trim();
                party = columns[1].trim();
                donor = columns[5].trim().replace(/"/g, '');
                const amountStr = columns[8].trim().replace(/\./g, '').replace(',', '.');
                amount = parseFloat(amountStr);
            }

            if (!candidate || !party || !donor || isNaN(amount)) return;

            parsedData.push({ candidate, party, donor, amount });

            if (!donorPartyMap.has(donor)) {
                donorPartyMap.set(donor, new Set());
            }
            donorPartyMap.get(donor).add(party);
        });

        // 2. Identify multi-party donors
        const multiPartyDonors = new Set();
        for (const [donor, parties] of donorPartyMap.entries()) {
            if (parties.size > 1) {
                multiPartyDonors.add(donor);
            }
        }

        // 3. Create nodes and edges
        parsedData.forEach((item, index) => {
            const { candidate, party, donor, amount } = item;

            if (!uniqueNodes.has(donor)) {
                nodes.add({ id: donor, label: donor, group: 'donor', title: 'Donante' });
                uniqueNodes.add(donor);
            }
            if (!uniqueNodes.has(party)) {
                nodes.add({ id: party, label: party, group: 'party', title: party }); // FIX: Show party name in title
                uniqueNodes.add(party);
            }
            if (!uniqueNodes.has(candidate)) {
                nodes.add({ id: candidate, label: candidate, group: 'candidate', title: 'Candidato' });
                uniqueNodes.add(candidate);
            }

            const edgeColor = multiPartyDonors.has(donor) ? '#FF5722' : '#388E3C'; // FEATURE: Highlight multi-party donors

            edges.add({
                id: `d${index}`,
                from: donor,
                to: candidate,
                label: amount.toLocaleString('es-CO', { style: 'currency', currency: 'COP' }),
                title: `Aportó: ${amount.toLocaleString('es-CO', { style: 'currency', currency: 'COP' })}`,
                arrows: 'to',
                color: { color: edgeColor }
            });

            const affiliationId = `a-${candidate}`;
            if (!edges.get(affiliationId)) {
                edges.add({
                    id: affiliationId,
                    from: candidate,
                    to: party,
                    arrows: 'to',
                    color: { inherit: 'from' }
                });
            }
        });

        const data = { nodes: nodes, edges: edges };
        const options = {
            nodes: {
                shape: 'dot',
                size: 20,
                font: { size: 14, color: '#1B5E20' },
                borderWidth: 2
            },
            edges: {
                width: 1.5,
                font: { size: 12, align: 'middle' }
            },
            groups: {
                donor: {
                    color: { background: '#FFF59D', border: '#FBC02D' },
                    shape: 'diamond'
                },
                party: {
                    color: { background: '#A1887F', border: '#5D4037' }, // Café con borde oscuro
                    size: 40, // FEATURE: Increased size
                    shape: 'triangle'
                },
                candidate: {
                    color: { background: '#AED581', border: '#689F38' }
                }
            },
            physics: {
                forceAtlas2Based: {
                    gravitationalConstant: -50,
                    centralGravity: 0.005,
                    springLength: 230,
                    springConstant: 0.18
                },
                maxVelocity: 146,
                solver: 'forceAtlas2Based',
                timestep: 0.35,
                stabilization: { iterations: 150 }
            },
            interaction: {
                tooltipDelay: 200,
                hideEdgesOnDrag: true
            }
        };

        new vis.Network(container, data, options);
    }
});
