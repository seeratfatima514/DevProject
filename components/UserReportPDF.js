'use client'; // Client-side only

import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { padding: 30, fontSize: 12 },
  title: { fontSize: 18, marginBottom: 10 },
  table: { display: 'table', width: 'auto', borderStyle: 'solid', borderWidth: 1, borderColor: '#bfbfbf' },
  tableRow: { flexDirection: 'row' },
  tableCol: { width: '16.67%', borderStyle: 'solid', borderWidth: 1, borderColor: '#bfbfbf', padding: 5 },
  tableHeader: { backgroundColor: '#f0f0f0', fontWeight: 'bold' },
  noData: { marginTop: 10 },
});

const UserReportPDF = ({ users }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <Text style={styles.title}>User Report - Mobile Bio Lab</Text>
      {users.length === 0 ? (
        <Text style={styles.noData}>No users found with current filters.</Text>
      ) : (
        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]}>
            <Text style={styles.tableCol}>Name</Text>
            <Text style={styles.tableCol}>VU ID</Text>
            <Text style={styles.tableCol}>Email</Text>
            <Text style={styles.tableCol}>City</Text>
            <Text style={styles.tableCol}>Role</Text>
            <Text style={styles.tableCol}>Status</Text>
          </View>
          {users.map((u, index) => (
            <View key={index} style={styles.tableRow}>
              <Text style={styles.tableCol}>{`${u.firstName} ${u.lastName}`}</Text>
              <Text style={styles.tableCol}>{u.vuId}</Text>
              <Text style={styles.tableCol}>{u.email}</Text>
              <Text style={styles.tableCol}>{u.city}</Text>
              <Text style={styles.tableCol}>{u.role}</Text>
              <Text style={styles.tableCol}>{u.status}</Text>
            </View>
          ))}
        </View>
      )}
    </Page>
  </Document>
);

export default UserReportPDF;